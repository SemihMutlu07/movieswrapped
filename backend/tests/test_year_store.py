"""Stored year wraps keep the last good payload across any later failed attempt."""

from __future__ import annotations

import copy
import json
from pathlib import Path

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from app.services.diary_year import write_stored_year
from app.services.import_year_wrapped import format_plan, main, plan_import, rows_for_commit
from app.services.year_store import (
    UNTRUSTWORTHY,
    apply_wrap_result,
    assigned_poster,
    fill_film_credits,
    fill_film_twin_posters,
    fill_posters,
    film_twin_slugs,
    fold_wrap_results,
    read_published_year,
)

# The property below uses this set, not the helper, so a change to either side fails.
BAD = frozenset({
    "failed",
    "private",
    "empty",
    "needs_rescrape",
    "empty_year",
    "private_or_missing",
    "scrape_blocked",
    "partial",
    "scrape_failed",
    "timeout",
    "network_error",
    "rate_limited",
    "user_not_found",
    "private_diary",
})

DETAILS = [
    "ok",
    "tiny",
    "no_ratings",
    "no_reviews",
    "diary_not_used",
    "empty_year",
    "private_or_missing",
    "scrape_blocked",
    "partial",
    "failed",
    "private",
    "empty",
    "needs_rescrape",
]


def _good(attempt: dict) -> bool:
    if attempt["detail_status"] in BAD:
        return False
    payload = attempt.get("payload")
    if not isinstance(payload, dict) or payload.get("ok") is False:
        return False
    entries = payload.get("entries")
    return isinstance(entries, list) and len(entries) > 0


def test_untrustworthy_statuses_match_the_property_set():
    assert UNTRUSTWORTHY == BAD


slug_text = st.from_regex(r"[a-z][a-z0-9_]{0,7}", fullmatch=True)
entry_strategy = st.fixed_dictionaries({
    "title": st.text(min_size=1, max_size=20),
    "slug": slug_text,
    "rating": st.one_of(st.none(), st.just(2.5), st.just(0), st.just(5.0)),
})
payload_strategy = st.one_of(
    st.none(),
    st.just({}),
    st.just({"ok": True, "entries": []}),
    st.just({"ok": False, "entries": [{"title": "nope", "slug": "nope"}]}),
    st.lists(entry_strategy, min_size=1, max_size=3).map(
        lambda entries: {"ok": True, "source": "diary_html", "entries": entries}
    ),
)


def _attempt(draw_payload, detail, last_error):
    entries = draw_payload.get("entries") if isinstance(draw_payload, dict) else None
    count = len(entries) if isinstance(entries, list) else 0
    return {
        "username": "ada",
        "year": 2026,
        "detail_status": detail,
        "payload": draw_payload,
        "stats": {"entry_count": count},
        "entry_count": count,
        "reason": last_error,
        "source": "diary_html",
        "last_error": last_error,
    }


attempt_strategy = st.builds(
    _attempt,
    payload_strategy,
    st.sampled_from(DETAILS),
    st.one_of(st.none(), st.text(min_size=1, max_size=40)),
)


@settings(max_examples=80)
@given(st.lists(attempt_strategy, min_size=1, max_size=8))
def test_last_good_payload_survives_any_later_attempt(attempts):
    attempts = copy.deepcopy(attempts)
    last_entries = None
    for attempt in attempts:
        if _good(attempt):
            last_entries = copy.deepcopy(attempt["payload"]["entries"])
    last_was_good = _good(attempts[-1])
    stored = fold_wrap_results(attempts)
    for attempt in attempts:
        payload = attempt.get("payload")
        if isinstance(payload, dict) and isinstance(payload.get("entries"), list):
            payload["entries"].append({"title": "mutated-after-fold"})
    got = stored["payload"]["entries"] if isinstance(stored.get("payload"), dict) else None
    assert got == last_entries
    assert stored["status"] in {"ok", "failed", "private", "empty", "needs_rescrape"}
    if last_was_good:
        assert stored["last_error"] is None
        assert stored["status"] == "ok"
    elif stored["status"] == "empty" and not last_entries:
        assert stored["last_error"] is None
    else:
        assert stored["last_error"]


def test_flagged_diary_keeps_null_rating_and_needs_rescrape_status():
    flagged = {
        "username": "ada",
        "year": 2026,
        "detail_status": "needs_rescrape",
        "payload": {
            "ok": True,
            "needs_rescrape": True,
            "source": "diary_html",
            "entries": [
                {"title": "Heat", "slug": "heat", "rating": None},
                {"title": "Fargo", "slug": "fargo", "rating": 4.0},
            ],
        },
        "stats": {"entry_count": 2, "rated_count": 1, "average_rating": 4.0},
        "entry_count": 2,
        "source": "diary_html",
        "last_error": None,
    }
    stored = apply_wrap_result(None, flagged)
    assert stored["status"] == "needs_rescrape"
    assert stored["last_error"] is None
    assert [row["rating"] for row in stored["payload"]["entries"]] == [None, 4.0]
    assert stored["payload"]["needs_rescrape"] is True
    failed = {
        "username": "ada",
        "year": 2026,
        "detail_status": "scrape_blocked",
        "payload": None,
        "entry_count": 0,
        "reason": "challenged",
        "last_error": "challenged",
    }
    kept = apply_wrap_result(stored, failed)
    assert [row["rating"] for row in kept["payload"]["entries"]] == [None, 4.0]
    assert kept["status"] == "needs_rescrape"


def test_failed_attempt_keeps_entries_and_records_the_error():
    good = {
        "username": "ada",
        "year": 2026,
        "detail_status": "ok",
        "payload": {"ok": True, "entries": [{"title": "Heat", "slug": "heat", "rating": 2.5}]},
        "stats": {"entry_count": 1},
        "entry_count": 1,
        "source": "diary_html",
        "last_error": None,
    }
    failed = {
        "username": "ada",
        "year": 2026,
        "detail_status": "scrape_blocked",
        "payload": None,
        "entry_count": 0,
        "reason": "Letterboxd challenged the diary.",
        "last_error": "Letterboxd challenged the diary.",
        "source": None,
    }
    stored = apply_wrap_result(apply_wrap_result(None, good), failed)
    assert stored["payload"]["entries"] == [{"title": "Heat", "slug": "heat", "rating": 2.5}]
    assert stored["status"] == "needs_rescrape"
    assert stored["last_error"] == "Letterboxd challenged the diary."
    assert stored["entry_count"] == 1


def test_letterboxd_poster_wins_over_tmdb():
    row = {"slug": "heat", "title": "Heat", "poster_url": "https://image.tmdb.org/t/p/w342/old.jpg", "poster_source": "tmdb"}
    film = {"poster_url": "https://a.ltrbxd.com/heat.jpg", "poster_source": "letterboxd"}
    assert assigned_poster(row, film) == ("https://a.ltrbxd.com/heat.jpg", "letterboxd")


def test_tmdb_fills_only_a_blank_top_rated_row():
    payload = {
        "entries": [
            {"title": "Heat", "slug": "heat", "release_year": 1995},
            {"title": "Fargo", "slug": "fargo"},
        ],
        "stats": {"top_rated": [{"title": "Heat", "slug": "heat", "release_year": 1995}]},
    }
    calls: list[str] = []

    def lookup(title, year):
        calls.append(title)
        return "https://image.tmdb.org/t/p/w342/heat.jpg"

    fill_posters(payload, {}, tmdb_lookup=lookup)
    assert calls == ["Heat"]
    assert payload["stats"]["top_rated"][0]["poster_source"] == "tmdb"
    assert payload["entries"][0]["poster_url"].endswith("/heat.jpg")
    assert "poster_url" not in payload["entries"][1]


def test_read_path_serves_a_stored_tmdb_poster_labelled_tmdb():
    payload = {
        "entries": [{
            "title": "Heat",
            "slug": "heat",
            "poster_url": "https://image.tmdb.org/t/p/w342/heat.jpg",
            "poster_source": "tmdb",
        }],
        "stats": {"top_rated": [{
            "title": "Heat",
            "slug": "heat",
            "poster_url": "https://image.tmdb.org/t/p/w342/heat.jpg",
            "poster_source": "letterboxd",
        }]},
    }
    fill_posters(payload, {})
    assert payload["entries"][0]["poster_url"].endswith("/heat.jpg")
    assert payload["entries"][0]["poster_source"] == "tmdb"
    assert payload["stats"]["top_rated"][0]["poster_source"] == "tmdb"


def test_film_twin_posters_prefer_letterboxd_and_never_call_tmdb():
    payload = {
        "entries": [{"title": "Heat", "slug": "heat", "poster_url": "https://a.ltrbxd.com/heat.jpg"}],
        "stats": {
            "top_rated": [],
            "film_twin": {
                "twin_username": "bea",
                "gift_film": {
                    "slug": "aftersun",
                    "title": "Aftersun",
                    "poster": "https://image.tmdb.org/t/p/w342/old.jpg",
                    "poster_source": "tmdb",
                    "twin_rating": 5.0,
                },
                "unseen_favorites": [{
                    "slug": "past-lives",
                    "title": "Past Lives",
                    "poster": "",
                    "twin_rating": 4.5,
                }],
            },
        },
    }
    catalog = {
        "aftersun": {"slug": "aftersun", "poster_url": "https://a.ltrbxd.com/aftersun.jpg", "poster_source": "letterboxd", "year": 2022},
        "past-lives": {"slug": "past-lives", "poster_url": "https://a.ltrbxd.com/past-lives.jpg", "poster_source": "letterboxd", "year": 2023},
    }
    fill_film_twin_posters(payload, catalog)
    gift = payload["stats"]["film_twin"]["gift_film"]
    unseen = payload["stats"]["film_twin"]["unseen_favorites"][0]
    assert gift["poster"] == "https://a.ltrbxd.com/aftersun.jpg"
    assert gift["poster_source"] == "letterboxd"
    assert gift["year"] == 2022
    assert gift["film_url"] == "https://letterboxd.com/film/aftersun/"
    assert unseen["poster"] == "https://a.ltrbxd.com/past-lives.jpg"
    assert unseen["year"] == 2023
    assert film_twin_slugs(payload) == ["aftersun", "past-lives"]


def test_live_tmdb_lookup_never_replaces_a_letterboxd_poster():
    payload = {
        "entries": [{
            "title": "Heat",
            "slug": "heat",
            "release_year": 1995,
            "poster_url": "https://a.ltrbxd.com/heat.jpg",
            "poster_source": "letterboxd",
        }],
        "stats": {"top_rated": [{
            "title": "Heat",
            "slug": "heat",
            "release_year": 1995,
            "poster_url": "https://a.ltrbxd.com/heat.jpg",
            "poster_source": "letterboxd",
        }]},
    }

    def lookup(title, year):
        raise AssertionError("tmdb")

    fill_posters(payload, {}, tmdb_lookup=lookup)
    assert payload["stats"]["top_rated"][0]["poster_url"] == "https://a.ltrbxd.com/heat.jpg"
    assert payload["stats"]["top_rated"][0]["poster_source"] == "letterboxd"


def test_read_path_never_serves_a_denied_tmdb_poster(monkeypatch):
    monkeypatch.setenv("MW_TMDB_POSTER_DENYLIST", "sodoma")
    wrong = "https://image.tmdb.org/t/p/w342/wrong.jpg"
    payload = {
        "entries": [
            {"title": "Nesting 2", "slug": "nesting-2", "poster_url": wrong, "poster_source": "tmdb"},
            {"title": "Blank", "slug": "blank-2023"},
            {"title": "The Tree", "slug": "the-tree-2015", "poster_url": "https://a.ltrbxd.com/tree.jpg"},
        ],
        "stats": {"top_rated": [{"title": "Sodoma", "film_url": "https://letterboxd.com/film/sodoma/", "release_year": 1970}]},
    }
    calls: list[str] = []

    def lookup(title, year):
        calls.append(title)
        return wrong

    fill_posters(payload, {"blank-2023": {"poster_url": wrong, "poster_source": "tmdb"}}, tmdb_lookup=lookup)
    assert calls == []
    assert payload["entries"][0]["poster_url"] is None
    assert payload["entries"][0]["poster_source"] is None
    assert "poster_url" not in payload["entries"][1]
    assert payload["entries"][2]["poster_source"] == "letterboxd"
    assert "poster_url" not in payload["stats"]["top_rated"][0]


def _diary(username: str, entries: list[dict]) -> dict:
    return {
        "ok": True,
        "username": username,
        "year": 2026,
        "source": "diary_html",
        "stats": {
            "entry_count": len(entries),
            "top_rated": [
                {
                    "title": entries[0]["title"],
                    "film_url": entries[0]["film_url"],
                    "poster_url": "https://a.ltrbxd.com/heat.jpg",
                    "poster_source": "letterboxd",
                }
            ] if entries else [],
        },
        "entries": entries,
        "coverage": {"source": "diary_html", "partial": False},
    }


@pytest.mark.asyncio
async def test_read_uses_supabase_payload_and_catalog_poster(monkeypatch):
    body = _diary("ada", [{
        "title": "Heat",
        "slug": "heat",
        "rating": 2.5,
        "film_url": "https://letterboxd.com/film/heat/",
    }])

    async def row(username, year):
        return {"username": username, "year": year, "status": "ok", "payload": body}

    async def films(slugs, **kwargs):
        assert "heat" in slugs
        assert "runtime" in (kwargs.get("columns") or "")
        assert "cast" in (kwargs.get("columns") or "")
        assert "year" in (kwargs.get("columns") or "")
        return {"heat": {"slug": "heat", "poster_url": "https://a.ltrbxd.com/heat.jpg", "poster_source": "letterboxd"}}

    monkeypatch.setattr("app.services.year_store.load_wrap_row", row)
    monkeypatch.setattr("app.services.year_store.load_film_map", films)
    monkeypatch.setattr("app.services.diary_year._tmdb_poster", lambda *_a, **_k: (_ for _ in ()).throw(AssertionError("tmdb")))

    published = await read_published_year("ada", 2026)
    assert published["state"] == "ready"
    assert published["store"] == "supabase"
    assert published["entries"][0]["rating"] == 2.5
    assert published["entries"][0]["poster_source"] == "letterboxd"
    assert published["stats"]["top_rated"][0]["poster_url"].endswith("/heat.jpg")


@pytest.mark.asyncio
async def test_read_loads_film_twin_slugs_and_fills_letterboxd_posters(monkeypatch):
    body = _diary("ada", [{
        "title": "Heat",
        "slug": "heat",
        "rating": 4.5,
        "film_url": "https://letterboxd.com/film/heat/",
        "poster_url": "https://a.ltrbxd.com/heat.jpg",
        "poster_source": "letterboxd",
    }])
    body["stats"]["film_twin"] = {
        "twin_username": "bea",
        "gift_film": {
            "slug": "aftersun",
            "title": "Aftersun",
            "poster": "https://image.tmdb.org/t/p/w342/old.jpg",
            "twin_rating": 5.0,
        },
        "unseen_favorites": [{
            "slug": "past-lives",
            "title": "Past Lives",
            "poster": "",
            "twin_rating": 4.5,
        }],
    }

    async def row(username, year):
        return {"username": username, "year": year, "status": "ok", "payload": body}

    async def films(slugs, **_kwargs):
        assert "aftersun" in slugs
        assert "past-lives" in slugs
        return {
            "heat": {"slug": "heat", "poster_url": "https://a.ltrbxd.com/heat.jpg", "poster_source": "letterboxd"},
            "aftersun": {"slug": "aftersun", "poster_url": "https://a.ltrbxd.com/aftersun.jpg", "poster_source": "letterboxd", "year": 2022},
            "past-lives": {"slug": "past-lives", "poster_url": "https://a.ltrbxd.com/past-lives.jpg", "poster_source": "letterboxd", "year": 2023},
        }

    monkeypatch.setattr("app.services.year_store.load_wrap_row", row)
    monkeypatch.setattr("app.services.year_store.load_film_map", films)
    monkeypatch.setattr("app.services.diary_year._tmdb_poster", lambda *_a, **_k: (_ for _ in ()).throw(AssertionError("tmdb")))

    published = await read_published_year("ada", 2026)
    gift = published["stats"]["film_twin"]["gift_film"]
    unseen = published["stats"]["film_twin"]["unseen_favorites"][0]
    assert gift["poster"] == "https://a.ltrbxd.com/aftersun.jpg"
    assert gift["year"] == 2022
    assert unseen["poster"] == "https://a.ltrbxd.com/past-lives.jpg"


@pytest.mark.asyncio
async def test_read_copies_catalog_credits_onto_the_diary(monkeypatch):
    body = _diary("ada", [{
        "title": "Heat",
        "slug": "heat",
        "rating": 4.5,
        "film_url": "https://letterboxd.com/film/heat/",
    }])

    async def row(username, year):
        return {"username": username, "year": year, "status": "ok", "payload": body}

    async def films(slugs, **_kwargs):
        return {"heat": {
            "slug": "heat",
            "poster_url": "https://a.ltrbxd.com/heat.jpg",
            "poster_source": "letterboxd",
            "runtime": 170,
            "directors": ["Michael Mann"],
            "cast": ["Al Pacino", "Robert De Niro"],
            "genres": ["Crime"],
        }}

    monkeypatch.setattr("app.services.year_store.load_wrap_row", row)
    monkeypatch.setattr("app.services.year_store.load_film_map", films)
    monkeypatch.setattr("app.services.diary_year._tmdb_poster", lambda *_a, **_k: (_ for _ in ()).throw(AssertionError("tmdb")))

    published = await read_published_year("ada", 2026)
    entry = published["entries"][0]
    assert entry["runtime"] == 170
    assert entry["cast"] == ["Al Pacino", "Robert De Niro"]
    assert entry["directors"] == ["Michael Mann"]
    assert entry["genres"] == ["Crime"]
    assert published["stats"]["top_rated"][0]["runtime"] == 170


def test_fill_film_credits_copies_catalog_values_onto_blank_rows():
    payload = {
        "entries": [
            {"title": "Heat", "slug": "heat"},
            {"title": "Fargo", "slug": "fargo", "runtime": 98, "cast": ["Frances McDormand"]},
        ],
        "stats": {"top_rated": [{"title": "Heat", "slug": "heat"}]},
    }
    fill_film_credits(payload, {
        "heat": {
            "runtime": 170,
            "directors": ["Michael Mann"],
            "cast": ["Al Pacino", "Robert De Niro"],
            "genres": ["Crime", "Drama"],
        },
        "fargo": {
            "runtime": 170,
            "cast": ["Should not overwrite"],
            "directors": ["Joel Coen"],
        },
    })
    heat = payload["entries"][0]
    assert heat["runtime"] == 170
    assert heat["cast"] == ["Al Pacino", "Robert De Niro"]
    assert heat["directors"] == ["Michael Mann"]
    assert heat["genres"] == ["Crime", "Drama"]
    assert payload["stats"]["top_rated"][0]["runtime"] == 170
    fargo = payload["entries"][1]
    assert fargo["runtime"] == 98
    assert fargo["cast"] == ["Frances McDormand"]
    assert fargo["directors"] == ["Joel Coen"]


def test_fill_film_credits_ignores_empty_catalog_values():
    payload = {"entries": [{"title": "Heat", "slug": "heat"}], "stats": {}}
    fill_film_credits(payload, {"heat": {"runtime": 0, "cast": [], "directors": None, "genres": [""]}})
    assert "runtime" not in payload["entries"][0]
    assert "cast" not in payload["entries"][0]
    assert "directors" not in payload["entries"][0]
    assert "genres" not in payload["entries"][0]


@pytest.mark.asyncio
async def test_read_never_searches_tmdb_for_a_blank_poster(monkeypatch):
    body = _diary("ada", [{
        "title": "Heat",
        "slug": "heat",
        "rating": 4.5,
        "film_url": "https://letterboxd.com/film/heat/",
    }])
    body["stats"]["top_rated"][0].pop("poster_url")
    body["stats"]["top_rated"][0].pop("poster_source")

    async def row(username, year):
        return {"username": username, "year": year, "status": "ok", "payload": body}

    async def no_films(_slugs, **_kwargs):
        return {}

    monkeypatch.setattr("app.services.year_store.load_wrap_row", row)
    monkeypatch.setattr("app.services.year_store.load_film_map", no_films)

    published = await read_published_year("ada", 2026)
    assert published["state"] == "ready"
    assert "poster_url" not in published["stats"]["top_rated"][0]
    assert "poster_url" not in published["entries"][0]


@pytest.mark.asyncio
async def test_read_uses_year_checked_tmdb_when_letterboxd_is_blank(monkeypatch):
    body = _diary("ada", [{
        "title": "Heat",
        "slug": "heat",
        "rating": 4.5,
        "film_url": "https://letterboxd.com/film/heat/",
        "release_year": 1995,
    }])
    body["stats"]["top_rated"][0].pop("poster_url")
    body["stats"]["top_rated"][0].pop("poster_source")
    body["stats"]["top_rated"][0]["release_year"] = 1995

    async def row(username, year):
        return {"username": username, "year": year, "status": "ok", "payload": body}

    async def no_films(_slugs, **_kwargs):
        return {}

    def lookup(title, year):
        assert title == "Heat"
        assert year == 1995
        return "https://image.tmdb.org/t/p/w342/heat.jpg"

    monkeypatch.setattr("app.services.year_store.load_wrap_row", row)
    monkeypatch.setattr("app.services.year_store.load_film_map", no_films)
    monkeypatch.setattr("app.services.diary_year._tmdb_poster", lookup)

    published = await read_published_year("ada", 2026)
    assert published["state"] == "ready"
    assert published["stats"]["top_rated"][0]["poster_url"].endswith("/heat.jpg")
    assert published["stats"]["top_rated"][0]["poster_source"] == "tmdb"
    assert published["entries"][0]["poster_source"] == "tmdb"


@pytest.mark.asyncio
async def test_read_falls_back_to_static_json_then_being_prepared(monkeypatch, tmp_path):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path))

    async def no_row(_username, _year):
        return None

    async def no_films(_slugs, **_kwargs):
        return {}

    monkeypatch.setattr("app.services.year_store.load_wrap_row", no_row)
    monkeypatch.setattr("app.services.year_store.load_film_map", no_films)
    monkeypatch.setattr("app.services.diary_year._tmdb_poster", lambda *_a, **_k: None)

    missing = await read_published_year("zzznone", 2026)
    assert missing["state"] == "being_prepared"
    assert missing["entries"] == []

    write_stored_year(_diary("ada", [{
        "title": "Heat",
        "slug": "heat",
        "rating": 2.5,
        "film_url": "https://letterboxd.com/film/heat/",
    }]))
    stored = await read_published_year("ada", 2026)
    assert stored["state"] == "ready"
    assert stored["store"] == "static"
    assert stored["entries"][0]["rating"] == 2.5


def test_import_dry_run_counts_and_does_not_rewrite_ratings(tmp_path, capsys):
    directory = tmp_path / "2026"
    directory.mkdir()
    (directory / "index.json").write_text("{}", encoding="utf-8")
    ada = _diary("ada", [{
        "title": "Heat",
        "slug": "heat",
        "rating": 2.5,
        "film_url": "https://letterboxd.com/film/heat/",
    }])
    ada["entries"].append({"title": "Unrated", "slug": "unrated", "rating": None, "film_url": "https://letterboxd.com/film/unrated/"})
    (directory / "ada.json").write_text(json.dumps(ada), encoding="utf-8")
    (directory / "quiet.json").write_text(json.dumps(_diary("quiet", [])), encoding="utf-8")

    assert main(["--year", "2026", "--dir", str(directory)]) == 0
    printed = capsys.readouterr().out
    assert "good 1" in printed
    assert "empty 1" in printed
    assert "needs_rescrape 0" in printed
    assert "skipped 1" in printed
    assert "dry-run: nothing written" in printed

    plan = plan_import(directory, 2026)
    assert "index.json" in plan["skipped"]
    wraps, films = rows_for_commit(plan, {}, {})
    by_user = {row["username"]: row for row in wraps}
    ratings = [row["rating"] for row in by_user["ada"]["payload"]["entries"]]
    assert ratings == [2.5, None]
    assert by_user["quiet"]["status"] == "empty"
    assert by_user["quiet"]["payload"] is None
    assert films[0]["poster_source"] == "letterboxd"

    kept, _films = rows_for_commit(plan, {"ada": by_user["ada"], "quiet": by_user["quiet"]}, {})
    again = {row["username"]: row for row in kept}
    assert again["ada"]["payload"]["entries"][0]["rating"] == 2.5
    assert again["quiet"]["payload"] is None
    assert "nothing written" in format_plan(plan, commit=False)


def test_commit_refuses_without_supabase_credentials(tmp_path, capsys):
    directory = tmp_path / "2026"
    _write_one(directory, "ada", entries=[{
        "title": "Heat",
        "slug": "heat",
        "rating": 2.5,
        "film_url": "https://letterboxd.com/film/heat/",
    }])
    assert main(["--year", "2026", "--dir", str(directory), "--commit"]) == 2
    assert "refusing to write" in capsys.readouterr().out


def test_import_empty_file_does_not_replace_a_good_payload(tmp_path):
    directory = tmp_path / "2026"
    directory.mkdir()
    previous = rows_for_commit(
        plan_import(_write_one(directory, "ada", entries=[{
            "title": "Heat",
            "slug": "heat",
            "rating": 2.5,
            "film_url": "https://letterboxd.com/film/heat/",
        }]), 2026),
        {},
        {},
    )[0][0]
    empty_dir = tmp_path / "empty"
    plan = plan_import(_write_one(empty_dir, "ada", entries=[]), 2026)
    stored = rows_for_commit(plan, {"ada": previous}, {})[0][0]
    assert stored["payload"]["entries"][0]["rating"] == 2.5
    assert stored["status"] == "empty"
    assert stored["last_error"]


def _write_one(directory: Path, username: str, *, entries: list[dict]) -> Path:
    directory.mkdir(parents=True, exist_ok=True)
    payload = _diary(username, entries)
    (directory / f"{username}.json").write_text(json.dumps(payload), encoding="utf-8")
    return directory
