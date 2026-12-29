"""Poster verification for generated wraps."""

from __future__ import annotations

import json

import pytest

from app.services import batch_year, verify_posters as vp
from app.services.diary_year import write_stored_year
from app.services.letterboxd_posters import TMDB_POSTER_DENYLIST, PosterResolver
from tests.test_batch_year import _entry, _page, _payload

LB = "https://a.ltrbxd.com/resized/film-poster/1/heat-0-230-0-345-crop.jpg"
TMDB = "https://image.tmdb.org/t/p/w342/x.jpg"


def _wrap(user="ada", **posters):
    return _payload(user, [{**_entry(slug.replace("_", "-")), "poster_url": url} for slug, url in posters.items()])


@pytest.fixture(autouse=True)
def _isolated(tmp_path, monkeypatch):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path / "store"))
    monkeypatch.setenv("LETTERBOXD_POSTER_CACHE", str(tmp_path / "posters.json"))
    monkeypatch.setenv("FILM_META_PATH", str(tmp_path / "meta.json"))
    monkeypatch.delenv("MW_TMDB_POSTER_DENYLIST", raising=False)
    monkeypatch.setattr(batch_year, "chrome131_fetch", lambda url, _t: _page("", url, status=404))
    monkeypatch.setattr(vp, "FILM_DELAY_SECONDS", 0)


def test_counts_and_lists_missing_without_failing():
    report = vp.verify_posters([_wrap(heat=LB, fargo=TMDB, alien=None), _wrap("bob", heat=LB)])
    assert report["ok"]
    assert report["films"] == {"letterboxd": 1, "tmdb": 1, "missing": 1, "invalid": 0}
    assert report["entries"]["letterboxd"] == 2
    assert [item["slug"] for item in report["missing"]] == ["alien"]
    assert "alien" in vp.format_report(report)


def test_flags_tmdb_when_letterboxd_is_known_or_found_live():
    report = vp.verify_posters([_wrap(heat=TMDB), _wrap("bob", heat=LB)])
    assert report["violations"][0]["problem"] == "tmdb_where_letterboxd_exists"

    class _Live:
        stats: dict = {}

        def resolve(self, slug):
            return LB

        def close(self):
            pass

    assert not vp.verify_posters([_wrap(heat=TMDB)], resolver=_Live())["ok"]


@pytest.mark.parametrize("slug", sorted(TMDB_POSTER_DENYLIST))
def test_flags_the_four_cleared_films(slug):
    assert len(TMDB_POSTER_DENYLIST) == 4
    report = vp.verify_posters([_wrap(**{slug: TMDB})])
    assert report["violations"][0]["problem"] == "cleared_film_has_tmdb_poster"
    clean = vp.verify_posters([_wrap(**{slug: None})])
    assert clean["ok"] and clean["cleared_films"][0]["slug"] == slug


def test_flags_foreign_urls_and_unreadable_pages():
    assert vp.verify_posters([_wrap(heat="https://example.com/a.jpg")])["violations"][0]["problem"] == "invalid_poster_url"
    calls = []
    resolver = PosterResolver(fetch=lambda url, _t: calls.append(url) or _page("", url, status=429),
                              delay=0, sleeper=lambda _s: None)
    report = vp.verify_posters([_wrap(heat=TMDB, fargo=TMDB)], resolver=resolver)
    assert not report["ok"] and len(report["unverified"]) == 2 and len(calls) == 3


def test_cli_exit_codes(tmp_path):
    assert vp.main(["--offline"]) == 2
    write_stored_year(_wrap(heat=TMDB))
    assert vp.main([]) == 0
    (tmp_path / "posters.json").write_text(json.dumps({"heat": LB}))
    assert vp.main(["--offline"]) == 1
    report = json.loads((tmp_path / "store" / "_batch" / "2026-poster-check.json").read_text())
    assert report["violations"][0]["slug"] == "heat"


def test_cli_supabase_checks_the_served_poster(monkeypatch):
    monkeypatch.setattr(vp, "load_wraps_sync", lambda _y: {"ada": {"payload": _wrap(nesting_2=None)}})
    monkeypatch.setattr(vp, "load_films_sync", lambda _s: {"nesting-2": {"poster_url": TMDB, "poster_source": "tmdb"}})
    assert vp.main(["--source", "supabase", "--offline"]) == 1


def test_batch_cli_runs_the_check(tmp_path, monkeypatch, capsys):
    write_stored_year(_wrap(heat=TMDB))
    result = {"dry_run": False, "rows": [{"username": "ada", "status": "ok"}], "enrich": {}, "report": str(tmp_path / "r.json")}
    monkeypatch.setattr(batch_year, "run_batch", lambda **_k: result)
    assert batch_year.main(["--users", "ada", "--store", "json"]) == 0
    assert "poster check: PASS" in capsys.readouterr().out

    blocked = {**result, "enrich": {"poster_blocked": True}}
    monkeypatch.setattr(batch_year, "chrome131_fetch", lambda *_a: pytest.fail("fetched after a block"))
    assert vp.check_after_batch(blocked, year=2026, store="json") is False

    (tmp_path / "meta.json").write_text(json.dumps({"heat": {"no_letterboxd_poster_at": batch_year._now()}}))
    assert vp.check_after_batch(blocked, year=2026, store="json") is True

    (tmp_path / "posters.json").write_text(json.dumps({"heat": LB}))
    assert batch_year.main(["--users", "ada", "--store", "json"]) == 1


@pytest.mark.parametrize("status,confirmed", [(404, True), (500, False)])
def test_only_a_real_answer_confirms_no_letterboxd_poster(tmp_path, status, confirmed):
    meta: dict = {}
    resolver = PosterResolver(fetch=lambda url, _t: _page("", url, status=status), delay=0, sleeper=lambda _s: None)
    batch_year.enrich_films({"heat": {"title": "Heat", "year": 1995}}, meta=meta, meta_path=tmp_path / "m.json",
                            resolver=resolver, enrich_film=lambda *_a: {"tmdb_fetched": False}, force=False)
    assert ("no_letterboxd_poster_at" in meta["heat"]) is confirmed
