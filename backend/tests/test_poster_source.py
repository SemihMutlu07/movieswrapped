"""A poster's source comes from its URL host, never from a stale label.

Regression cover for the wrong-poster bug: a TMDB URL was labelled
``letterboxd`` by ``merge_top_rated_posters`` after a rescrape, and every later
step trusted that label. These tests pin the rule: only a ltrbxd.com URL can
be labelled or preferred as a Letterboxd poster.
"""

import asyncio
import json

import pytest

from app.services.diary_year import (
    FetchedPage,
    _attach_posters,
    merge_top_rated_posters,
)
from app.services.follower_refresh import enrich_letterboxd_posters
from app.services.import_year_wrapped import _poster_from, collect_films
from app.services.letterboxd_posters import (
    PosterResolver,
    truthful_poster_source,
    poster_source_for_url,
)
from app.services.year_store import assigned_poster, merge_film

LB_URL = "https://a.ltrbxd.com/resized/film-poster/5/0/9/6/7/50967-heat-0-230-0-345-crop.jpg?v=1"
TMDB_URL = "https://image.tmdb.org/t/p/w342/heat.jpg"


def _page(text="", status=200):
    return FetchedPage(status_code=status, text=text, headers={}, elapsed_ms=1, fetcher="test", url="u")


# --- the shared host rule -------------------------------------------------


def test_only_ltrbxd_hosts_are_a_letterboxd_poster():
    assert poster_source_for_url(LB_URL) == "letterboxd"
    assert poster_source_for_url("https://ltrbxd.com/x.jpg") == "letterboxd"
    assert poster_source_for_url(TMDB_URL) == "tmdb"
    assert poster_source_for_url("https://example.com/poster.jpg") is None
    assert poster_source_for_url("") is None
    assert poster_source_for_url(None) is None


def test_a_declared_letterboxd_label_never_survives_a_tmdb_url():
    assert truthful_poster_source(TMDB_URL, "letterboxd") == "tmdb"
    assert truthful_poster_source(LB_URL, "tmdb") == "letterboxd"
    assert truthful_poster_source("https://example.com/p.jpg", "letterboxd") is None
    assert truthful_poster_source(TMDB_URL, "tmdb") == "tmdb"


def test_resolver_cache_drops_foreign_urls(tmp_path):
    path = tmp_path / "cache.json"
    path.write_text(json.dumps({"heat": TMDB_URL, "fargo": LB_URL}), encoding="utf-8")
    resolver = PosterResolver(fetch=lambda u, t: pytest.fail("cached"), cache_path=path)
    assert resolver.resolve("fargo") == LB_URL
    assert "heat" not in resolver.cache


# --- the original pairing bug --------------------------------------------


def test_attach_posters_fills_from_tmdb_only_when_blank(monkeypatch):
    monkeypatch.setenv("TMDB_API_KEY", "test-key")
    monkeypatch.setattr(
        "app.services.diary_year._tmdb_poster",
        lambda title, year: "https://image.tmdb.org/t/p/w342/heat.jpg" if title == "Heat" and year == 1995 else None,
    )
    stats = {"top_rated": [
        {"title": "Heat", "release_year": 1995},
        {"title": "Fargo", "release_year": 1996, "poster_url": LB_URL, "poster_source": "letterboxd"},
    ]}
    _attach_posters(stats)
    assert stats["top_rated"][0]["poster_url"].endswith("/heat.jpg")
    assert stats["top_rated"][0]["poster_source"] == "tmdb"
    assert stats["top_rated"][1]["poster_url"] == LB_URL
    assert stats["top_rated"][1]["poster_source"] == "letterboxd"


def test_rescrape_keeps_a_stored_letterboxd_poster_over_a_fresh_tmdb_one():
    previous = [{
        "title": "Heat", "watch_date": "2026-01-02", "film_url": "https://letterboxd.com/film/heat/",
        "poster_url": LB_URL, "poster_source": "letterboxd",
    }]
    fresh = [{
        "title": "Heat", "watch_date": "2026-01-02", "film_url": "https://letterboxd.com/film/heat/",
        "poster_url": TMDB_URL, "poster_source": "tmdb",
    }]
    row = merge_top_rated_posters(previous, fresh)[0]
    assert (row["poster_url"], row["poster_source"]) == (LB_URL, "letterboxd")


def test_merge_never_pairs_a_tmdb_url_with_a_letterboxd_source():
    previous = [{
        "title": "Heat", "watch_date": "2026-01-02", "film_url": "https://letterboxd.com/film/heat/",
        "poster_url": LB_URL, "poster_source": "letterboxd",
    }]
    fresh = [{
        "title": "Heat", "watch_date": "2026-01-02", "film_url": "https://letterboxd.com/film/heat/",
        "poster_url": TMDB_URL,
    }]
    row = merge_top_rated_posters(previous, fresh)[0]
    assert row["poster_source"] != "letterboxd" or poster_source_for_url(row["poster_url"]) == "letterboxd"
    assert (row["poster_url"], row["poster_source"]) == (LB_URL, "letterboxd")


def test_merge_repairs_a_stored_tmdb_url_labelled_letterboxd():
    previous = [{
        "title": "Heat", "watch_date": "2026-01-02", "film_url": "https://letterboxd.com/film/heat/",
        "poster_url": TMDB_URL, "poster_source": "letterboxd",
    }]
    fresh = [{
        "title": "Heat", "watch_date": "2026-01-02", "film_url": "https://letterboxd.com/film/heat/",
    }]
    row = merge_top_rated_posters(previous, fresh)[0]
    assert row["poster_url"] == TMDB_URL
    assert row["poster_source"] == "tmdb"


def test_merge_copies_a_stored_letterboxd_poster_and_its_source_together():
    previous = [{
        "title": "Heat", "watch_date": "2026-01-02", "film_url": "https://letterboxd.com/film/heat/",
        "poster_url": LB_URL, "poster_source": "letterboxd",
    }]
    fresh = [{"title": "Heat", "watch_date": "2026-01-02", "film_url": "https://letterboxd.com/film/heat/"}]
    row = merge_top_rated_posters(previous, fresh)[0]
    assert row["poster_url"] == LB_URL
    assert row["poster_source"] == "letterboxd"


# --- read path: assigned_poster ------------------------------------------


def test_assigned_poster_does_not_prefer_a_tmdb_url_labelled_letterboxd():
    row = {"poster_url": LB_URL, "poster_source": "letterboxd"}
    film = {"poster_url": TMDB_URL, "poster_source": "letterboxd"}
    assert assigned_poster(row, film) == (LB_URL, "letterboxd")


def test_assigned_poster_serves_a_stored_tmdb_url_labelled_tmdb():
    row = {"poster_url": TMDB_URL, "poster_source": "letterboxd"}
    assert assigned_poster(row, None) == (TMDB_URL, "tmdb")


def test_assigned_poster_returns_a_real_letterboxd_film_poster():
    row = {"poster_url": TMDB_URL, "poster_source": "tmdb"}
    film = {"poster_url": LB_URL, "poster_source": "letterboxd"}
    assert assigned_poster(row, film) == (LB_URL, "letterboxd")


# --- films table merge ----------------------------------------------------


def test_merge_film_lets_a_real_letterboxd_poster_replace_a_labelled_tmdb_one():
    previous = {"slug": "heat", "poster_url": TMDB_URL, "poster_source": "letterboxd"}
    incoming = {"slug": "heat", "poster_url": LB_URL, "poster_source": "letterboxd"}
    merged = merge_film(previous, incoming)
    assert (merged["poster_url"], merged["poster_source"]) == (LB_URL, "letterboxd")


def test_merge_film_keeps_a_real_letterboxd_poster_over_a_labelled_tmdb_one():
    previous = {"slug": "heat", "poster_url": LB_URL, "poster_source": "letterboxd"}
    incoming = {"slug": "heat", "poster_url": TMDB_URL, "poster_source": "letterboxd"}
    merged = merge_film(previous, incoming)
    assert (merged["poster_url"], merged["poster_source"]) == (LB_URL, "letterboxd")


def test_merge_film_stores_a_tmdb_url_with_the_tmdb_source():
    merged = merge_film(None, {"slug": "heat", "poster_url": TMDB_URL, "poster_source": "letterboxd"})
    assert (merged["poster_url"], merged["poster_source"]) == (TMDB_URL, "tmdb")


# --- import: payload rows into the films catalog --------------------------


def test_poster_from_corrects_a_labelled_tmdb_row():
    assert _poster_from({"poster_url": TMDB_URL, "poster_source": "letterboxd"}) == (TMDB_URL, "tmdb")


def test_poster_from_keeps_a_real_letterboxd_row():
    assert _poster_from({"poster_url": LB_URL, "poster_source": "letterboxd"}) == (LB_URL, "letterboxd")


def test_poster_from_rejects_an_unknown_host_labelled_letterboxd():
    assert _poster_from({"poster_url": "https://example.com/p.jpg", "poster_source": "letterboxd"}) is None


def test_collect_films_never_labels_a_tmdb_poster_letterboxd():
    payload = {
        "entries": [],
        "stats": {"top_rated": [{
            "title": "Heat", "film_url": "https://letterboxd.com/film/heat/",
            "poster_url": TMDB_URL, "poster_source": "letterboxd",
        }]},
    }
    films = collect_films(payload)
    assert films["heat"]["poster_source"] == "tmdb"


# --- batch meta and film rows ---------------------------------------------


def test_film_row_corrects_a_meta_entry_labelled_letterboxd():
    from app.services.batch_year import _film_row

    row = _film_row({"slug": "heat", "title": "Heat", "poster_url": TMDB_URL, "poster_source": "letterboxd"})
    assert row["poster_url"] == TMDB_URL
    assert row["poster_source"] == "tmdb"


def test_enrich_films_retries_letterboxd_on_a_tmdb_fallback_row(tmp_path):
    from app.services.batch_year import enrich_films

    meta = {"heat": {
        "slug": "heat", "title": "Heat", "year": 1995, "poster_url": TMDB_URL, "poster_source": "letterboxd",
        "poster_checked": True, "tmdb_fetched": True, "tmdb_poster": TMDB_URL, "tmdb_year": "1995-12-15",
    }}
    meta_path = tmp_path / "film_meta.json"
    resolver = PosterResolver(fetch=lambda u, t: _page("Not found", 404), delay=0, sleeper=lambda _s: None)
    enrich_films(
        {"heat": {"title": "Heat", "year": 1995}},
        meta=meta, meta_path=meta_path, resolver=resolver,
        enrich_film=lambda *a: {"tmdb_fetched": True}, force=False,
    )
    assert meta["heat"]["poster_url"] == TMDB_URL
    assert meta["heat"]["poster_source"] == "tmdb"


# --- follower refresh enrich ---------------------------------------------


class _StubResolver:
    def __init__(self, url):
        self.url = url
        self.stats = {}

    def resolve(self, slug):
        return self.url

    def close(self):
        pass


def test_enrich_letterboxd_ignores_a_non_ltrbxd_resolver_answer(monkeypatch, tmp_path):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path))
    monkeypatch.delenv("TMDB_API_KEY", raising=False)
    path = tmp_path / "2026" / "ada.json"
    path.parent.mkdir(parents=True)
    payload = {
        "ok": True, "username": "ada", "year": 2026, "source": "diary_html",
        "stats": {"top_rated": [{
            "title": "Heat", "release_year": 1995, "film_url": "https://letterboxd.com/film/heat/",
            "poster_url": None,
        }]},
        "entries": [],
        "coverage": {"source": "diary_html", "partial": False},
    }
    path.write_text(json.dumps(payload), encoding="utf-8")
    report = enrich_letterboxd_posters(2026, only=["ada"], overwrite=True, resolver=_StubResolver(TMDB_URL))
    rows = json.loads(path.read_text(encoding="utf-8"))["stats"]["top_rated"]
    assert rows[0].get("poster_url") is None
    assert rows[0].get("poster_source") != "letterboxd"
    assert report["counts"]["missing"] == 1


# --- scripts/fix_posters.py ----------------------------------------------


def _film_rows():
    return [
        {"slug": "heat", "poster_url": TMDB_URL, "poster_source": "letterboxd"},
        {"slug": "fargo", "poster_url": None, "poster_source": None},
        {"slug": "alien", "poster_url": LB_URL, "poster_source": "letterboxd"},
        {"slug": "up", "poster_url": TMDB_URL, "poster_source": "tmdb"},
    ]


def test_select_targets_takes_every_non_ltrbxd_poster():
    from scripts.fix_posters import select_targets

    targets = select_targets(_film_rows())
    assert [t["slug"] for t in targets] == ["fargo", "heat", "up"]
    assert targets[2] == {"slug": "up", "old_url": TMDB_URL, "old_source": "tmdb"}
    assert targets[0]["old_url"] is None


def test_build_plan_keeps_only_found_and_verified_posters():
    from scripts.fix_posters import build_plan

    targets = [
        {"slug": "fargo", "old_url": None, "old_source": None},
        {"slug": "heat", "old_url": TMDB_URL, "old_source": "letterboxd"},
        {"slug": "up", "old_url": TMDB_URL, "old_source": "tmdb"},
    ]
    answers = {"fargo": LB_URL, "heat": None, "up": TMDB_URL}
    calls = []

    def verify(url):
        calls.append(url)
        return (200, "image/jpeg")

    plan = build_plan(targets, lambda slug: answers[slug], verify=verify, delay=0)
    assert [row["slug"] for row in plan["rows"]] == ["fargo"]
    assert plan["rows"][0]["new_url"] == LB_URL
    assert plan["rows"][0]["verify_status"] == 200
    assert calls == [LB_URL]
    counts = plan["counts"]
    assert (counts["selected"], counts["found"], counts["planned"], counts["failed"]) == (3, 1, 1, 2)


def test_build_plan_drops_a_poster_that_does_not_answer_200():
    from scripts.fix_posters import build_plan

    targets = [{"slug": "fargo", "old_url": None, "old_source": None}]
    plan = build_plan(targets, lambda slug: LB_URL, verify=lambda url: (404, "text/html"), delay=0)
    assert plan["rows"] == []
    assert plan["counts"]["unverified"] == 1
    assert plan["counts"]["planned"] == 0


def test_build_plan_stops_on_a_letterboxd_block():
    from app.services.letterboxd_posters import LetterboxdBlocked
    from scripts.fix_posters import build_plan

    targets = [
        {"slug": "a", "old_url": None, "old_source": None},
        {"slug": "b", "old_url": None, "old_source": None},
        {"slug": "c", "old_url": None, "old_source": None},
    ]

    def resolve(slug):
        if slug == "b":
            raise LetterboxdBlocked("challenged")
        return LB_URL

    plan = build_plan(targets, resolve, verify=lambda url: (200, "image/jpeg"), delay=0)
    assert plan["counts"]["blocked"] is True
    assert plan["counts"]["requested"] == 2
    assert [row["slug"] for row in plan["rows"]] == ["a"]


def test_apply_commit_and_rollback_update_one_row_per_call():
    from scripts.fix_posters import _apply

    rows = [
        {"slug": "fargo", "old_url": None, "old_source": None, "new_url": LB_URL, "new_source": "letterboxd"},
        {"slug": "heat", "old_url": TMDB_URL, "old_source": "letterboxd", "new_url": LB_URL, "new_source": "letterboxd"},
    ]
    calls = []

    async def update_one(table, match, values):
        calls.append((table, match, values))
        return True

    applied = asyncio.run(_apply(rows, forward=True, update_one=update_one))
    assert applied["applied"] == ["fargo", "heat"]
    assert calls[0] == ("films", {"slug": "eq.fargo", "poster_url": "is.null"},
                        {"poster_url": LB_URL, "poster_source": "letterboxd"})
    assert calls[1] == ("films", {"slug": "eq.heat", "poster_url": f"eq.{TMDB_URL}"},
                        {"poster_url": LB_URL, "poster_source": "letterboxd"})

    calls.clear()
    restored = asyncio.run(_apply(rows, forward=False, update_one=update_one))
    assert restored["applied"] == ["heat", "fargo"]
    assert calls[0] == ("films", {"slug": "eq.heat", "poster_url": f"eq.{LB_URL}"},
                        {"poster_url": TMDB_URL, "poster_source": "letterboxd"})
    assert calls[1] == ("films", {"slug": "eq.fargo", "poster_url": f"eq.{LB_URL}"},
                        {"poster_url": None, "poster_source": None})


def test_commit_refuses_without_ops_credentials(tmp_path):
    from scripts.fix_posters import PosterPlanError, commit_plan

    with pytest.raises(PosterPlanError):
        commit_plan({"rows": []})


def test_dry_run_writes_a_plan_and_no_database_write(monkeypatch, tmp_path, capsys):
    from scripts import fix_posters

    monkeypatch.setattr(fix_posters, "public_credentials", lambda env_file=None: ("https://example.supabase.co", "anon"))
    monkeypatch.setattr(fix_posters, "read_films", lambda url, key, limit=None: _film_rows())
    monkeypatch.setattr(fix_posters, "verify_poster_url", lambda url: (200, "image/jpeg"))

    class _FakeResolver:
        def __init__(self, **kwargs):
            self.stats = {"fetched": 0}

        def resolve(self, slug):
            return LB_URL if slug in ("fargo", "heat") else None

        def close(self):
            pass

    monkeypatch.setattr(fix_posters, "PosterResolver", _FakeResolver)
    plan_path = tmp_path / "plan.json"
    code = fix_posters.main(["--plan", str(plan_path)])
    assert code == 0
    plan = json.loads(plan_path.read_text(encoding="utf-8"))
    assert plan["counts"]["selected"] == 3
    assert [row["slug"] for row in plan["rows"]] == ["fargo", "heat"]
    assert plan["rows"][1]["old_source"] == "letterboxd"
    assert plan["rows"][1]["new_url"] == LB_URL
    out = capsys.readouterr().out
    assert "dry-run: nothing written to Supabase" in out
