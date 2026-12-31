"""Batch year CLI: targets, resume, classification, posters, and the dry run."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import pytest

from app.services.batch_year import (
    ACTIVITY_PAGE_CAP,
    build_targets,
    classify_account,
    estimate_requests,
    is_fresh,
    main,
    merge_activity,
    parse_activity_page,
    parse_films_watched_count,
    rebuild_index,
    run_batch,
    scrape_with_backoff,
)
from app.services.diary_year import DiaryYearError, FetchedPage, compute_year_stats, write_stored_year


def _page(html: str, url: str = "https://letterboxd.com/u/", status: int = 200) -> FetchedPage:
    return FetchedPage(status_code=status, text=html, headers={"content-type": "text/html"}, elapsed_ms=1, fetcher="test", url=url)


def _no_tmdb(slug, title, year, poster):
    return {"tmdb_fetched": True, "tmdb_id": 7, "runtime": 100, "directors": ["Director"], "cast": ["Actor"], "genres": ["Drama"], "tmdb_poster": None}


class _Resolver:
    def __init__(self):
        self.cache: dict[str, str] = {}
        self.stats = {"fetched": 0, "cache_hits": 0, "not_found": 0, "no_poster": 0, "failed": 0}
        self.calls: list[str] = []
        self.closed = False

    def resolve(self, slug: str):
        if slug in self.cache:
            self.stats["cache_hits"] += 1
            return self.cache[slug]
        self.calls.append(slug)
        self.stats["fetched"] += 1
        self.cache[slug] = f"https://a.ltrbxd.com/{slug}.jpg"
        return self.cache[slug]

    def close(self):
        self.closed = True


def _paths(tmp_path: Path) -> dict:
    return {
        "checkpoint": tmp_path / "checkpoint.json",
        "report": tmp_path / "report.json",
        "film_meta": tmp_path / "film_meta.json",
        "poster_cache": tmp_path / "posters.json",
    }


def _run(tmp_path, monkeypatch, **kwargs):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path / "store"))
    monkeypatch.delenv("TMDB_API_KEY", raising=False)
    monkeypatch.setattr("app.services.batch_year.load_films_sync", lambda _slugs: {})
    paths = _paths(tmp_path)
    defaults = {
        "seeds": ["semihmutsuz"],
        "year": 2026,
        "store": "json",
        "fetch": lambda url, timeout: _page("<html><title>Page not found</title></html>", url, status=404),
        "sleeper": lambda _s: None,
        "read_followers_fn": lambda seed, **_k: {"followers": [], "reported_count": 0, "pages": []},
        "enrich_film": _no_tmdb,
        "resolver": _Resolver(),
        "load_waitlist": lambda: [],
        "upsert_rows": lambda table, rows, on_conflict: True,
        "load_wraps": lambda _year: {},
        **paths,
    }
    defaults.update(kwargs)
    return run_batch(**defaults)


def _entry(slug: str, *, rating: float | None = 4.0, reviewed: bool = True, date: str = "2026-01-02") -> dict:
    return {
        "title": slug,
        "slug": slug,
        "release_year": 1999,
        "watch_date": date,
        "rating": rating,
        "rewatch": False,
        "reviewed": reviewed,
        "film_url": f"https://letterboxd.com/film/{slug}/",
    }


def _payload(username: str, entries: list[dict]) -> dict:
    return {
        "ok": True,
        "username": username,
        "year": 2026,
        "source": "diary_html",
        "entries": entries,
        "stats": compute_year_stats(entries),
        "coverage": {"source": "diary_html", "partial": False, "diary_entries": len(entries)},
        "pages": [{"page": 1, "count": len(entries)}],
        "page_count": 1,
    }


def test_targets_keep_first_occurrence_and_drop_invalid_names():
    targets = build_targets(
        ["SemihMutsuz", "fan"],
        ["semihmutsuz", "Not A Name", "newbie"],
        {"semihmutsuz": ["fan", "Fan", "pal"], "fan": ["pal", "other"]},
    )
    assert targets == ["semihmutsuz", "fan", "newbie", "pal", "other"]


def test_classify_statuses():
    assert classify_account(year=2026, error_code="scrape_blocked", error_message="challenged")["status"] == "scrape_blocked"
    assert classify_account(year=2026, error_code="rate_limited")["status"] == "scrape_blocked"
    assert classify_account(year=2026, error_code="user_not_found")["status"] == "private_or_missing"
    assert classify_account(year=2026, error_code="private_diary")["status"] == "private_or_missing"
    assert classify_account(year=2026, error_code="timeout")["status"] == "partial"
    assert classify_account(year=2026, partial=True, entry_count=10)["status"] == "partial"
    assert classify_account(year=2026, entry_count=0, diary_dated=0)["status"] == "empty_year"
    tiny = classify_account(year=2026, entry_count=3, diary_dated=3, rated_count=0, reviews_known=True, review_count=0)
    assert tiny["status"] == "tiny"
    assert "None rated" in tiny["reason"]
    assert classify_account(year=2026, entry_count=8, diary_dated=8, rated_count=0, reviews_known=True, review_count=2)["status"] == "no_ratings"
    assert classify_account(year=2026, entry_count=8, diary_dated=8, rated_count=8, reviews_known=True, review_count=0)["status"] == "no_reviews"
    assert classify_account(year=2026, entry_count=8, diary_dated=8, rated_count=8, reviews_known=False)["status"] == "ok"
    suspected = classify_account(year=2026, entry_count=1, diary_dated=1, films_count=40, activity_checked=False)
    assert suspected["status"] == "diary_not_used"
    assert "all-time" in suspected["reason"]
    assert "--activity-fallback" in suspected["reason"]
    checked = classify_account(
        year=2026, entry_count=1, diary_dated=1, rated_count=1, films_count=40,
        activity_checked=True, activity_added=0,
    )
    assert checked["status"] == "tiny"
    added = classify_account(
        year=2026, entry_count=12, diary_dated=1, rated_count=1, films_count=40,
        activity_checked=True, activity_added=11,
    )
    assert added["status"] == "diary_not_used"
    assert "activity added 11" in added["reason"]


def test_films_statistic_ignores_this_year_and_reads_a_heading():
    html = """
    <h4 class="profile-statistic"><a href="/watchthemengo/films/">
      <span class="value">1,842</span><span class="definition">Films</span>
    </a></h4>
    <h4 class="profile-statistic"><a>
      <span class="value">1</span><span class="definition">This year</span>
    </a></h4>
    """
    assert parse_films_watched_count(html) == 1842
    assert parse_films_watched_count('<h1 class="replace-count">40 films</h1>') == 40
    assert parse_films_watched_count("<html></html>") is None


def test_activity_page_keeps_watches_in_the_year_only():
    html = """
    <section class="activity-row">
      <p class="activity-summary">ada watched <a href="/film/already/">Already</a></p>
      <time datetime="2026-02-02T00:00:00Z"></time>
    </section>
    <section class="activity-row">
      <p class="activity-summary">ada liked <a href="/film/liked/">Liked</a></p>
      <time datetime="2026-02-03T00:00:00Z"></time>
    </section>
    <section class="activity-row">
      <p class="activity-summary">ada rewatched and reviewed <a href="/film/extra/">Extra</a>
        <span class="rating rated-8">x</span></p>
      <time datetime="2026-03-01T12:00:00Z"></time>
    </section>
    <section class="activity-row">
      <p class="activity-summary">ada watched <a href="/film/old/">Old</a></p>
      <time datetime="2025-11-01T00:00:00Z"></time>
    </section>
    """
    rows, older, saw_time = parse_activity_page(html, 2026)
    assert saw_time is True
    assert older is True
    assert [row["slug"] for row in rows] == ["already", "extra"]
    extra = rows[1]
    assert extra["rewatch"] is True
    assert extra["reviewed"] is True
    assert extra["rating"] == 4.0
    assert extra["watch_date"] == "2026-03-01"
    diary = [_entry("already")]
    added = merge_activity(diary, rows)
    assert [row["slug"] for row in added] == ["extra"]


def test_estimate_counts_polite_gaps_and_not_the_block_backoff():
    est = estimate_requests(
        follower_pages=2,
        diary_pages=4,
        users_to_scrape=2,
        films_probes=1,
        activity_page_cap=ACTIVITY_PAGE_CAP,
        poster_fetches=3,
        tmdb_lookups=3,
        page_delay=1.5,
        user_delay=1.5,
        film_delay=1.2,
    )
    expected = 2 * 1.5 + 4 * 1.5 + 2 * 1.5 + 1 * 1.5 + 3 * 1.2 + (3 * 2) / 25
    assert est["eta_seconds"] == round(expected, 1)
    assert est["tmdb_requests"] == 6
    assert est["activity_eta_seconds"] == round(ACTIVITY_PAGE_CAP * 1.5, 1)
    assert 90 not in (est["eta_seconds"],)


def test_fresh_diary_is_not_scraped_again(tmp_path, monkeypatch):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path / "store"))
    entries = [_entry(f"film-{i}", date=f"2026-01-{i+1:02d}") for i in range(6)]
    write_stored_year(_payload("semihmutsuz", entries))
    stored = (tmp_path / "store" / "2026" / "semihmutsuz.json").read_text(encoding="utf-8")

    def explode(*_a, **_k):
        raise AssertionError("diary was scraped")

    monkeypatch.setattr("app.services.batch_year.scrape_diary_year", explode)
    result = _run(
        tmp_path,
        monkeypatch,
        fetch=lambda url, timeout: (_ for _ in ()).throw(AssertionError(url)),
    )
    assert result["rows"][0]["status"] == "ok"
    updated = json.loads((tmp_path / "store" / "2026" / "semihmutsuz.json").read_text(encoding="utf-8"))
    assert [row["slug"] for row in updated["entries"]] == [row["slug"] for row in entries]
    assert updated["entries"][0]["poster_url"].endswith("/film-0.jpg")
    assert is_fresh(json.loads(stored), now=datetime.now(timezone.utc), fresh_days=7)


def test_stale_block_does_not_replace_the_stored_file(tmp_path, monkeypatch):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path / "store"))
    body = _payload("semihmutsuz", [_entry(f"film-{i}", date=f"2026-02-{i+1:02d}") for i in range(6)])
    body["generated_at"] = "2020-01-01T00:00:00Z"
    path = tmp_path / "store" / "2026" / "semihmutsuz.json"
    path.parent.mkdir(parents=True)
    path.write_text(json.dumps(body), encoding="utf-8")
    before = path.read_bytes()
    sleeps: list[float] = []

    def blocked(username, year, **_kwargs):
        raise DiaryYearError("scrape_blocked", "challenged")

    monkeypatch.setattr("app.services.batch_year.scrape_diary_year", blocked)
    result = _run(tmp_path, monkeypatch, sleeper=sleeps.append, retry_delay=90)
    assert result["rows"][0]["status"] == "scrape_blocked"
    assert result["rows"][0]["kept_previous"] is True
    assert path.read_bytes() == before
    assert sleeps == [90]


def test_short_diary_profiles_as_diary_not_used_without_rescrape(tmp_path, monkeypatch):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path / "store"))
    write_stored_year(_payload("watchthemengo", [_entry("already", date="2026-07-05")]))
    fetched: list[str] = []

    def fetch(url: str, _timeout: int) -> FetchedPage:
        fetched.append(url)
        return _page(
            """
            <h4 class="profile-statistic"><a href="/watchthemengo/films/">
              <span class="value">40</span><span class="definition">Films</span>
            </a></h4>
            """,
            url,
        )

    def explode(*_a, **_k):
        raise AssertionError("diary was scraped")

    monkeypatch.setattr("app.services.batch_year.scrape_diary_year", explode)
    result = _run(tmp_path, monkeypatch, seeds=["watchthemengo"], fetch=fetch)
    assert result["rows"][0]["status"] == "diary_not_used"
    assert result["rows"][0]["entry_count"] == 1
    assert fetched == ["https://letterboxd.com/watchthemengo/"]
    stored = json.loads((tmp_path / "store" / "2026" / "watchthemengo.json").read_text(encoding="utf-8"))
    assert stored["account_status"] == "diary_not_used"
    assert stored["coverage"]["films_watched_count"] == 40


def test_activity_fallback_adds_films_the_diary_did_not_date(tmp_path, monkeypatch):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path / "store"))
    write_stored_year(_payload("watchthemengo", [_entry("already", date="2026-07-05")]))

    def fetch(url: str, _timeout: int) -> FetchedPage:
        if url.rstrip("/").endswith("/watchthemengo"):
            return _page('<span class="value">40</span><span class="definition">Films</span>', url)
        return _page(
            """
            <section class="activity-row">
              <p class="activity-summary">ada watched <a href="/film/already/">Already</a></p>
              <time datetime="2026-07-05T00:00:00Z"></time>
            </section>
            <section class="activity-row">
              <p class="activity-summary">ada liked <a href="/film/liked/">Liked</a></p>
              <time datetime="2026-08-01T00:00:00Z"></time>
            </section>
            <section class="activity-row">
              <p class="activity-summary">ada rewatched <a href="/film/extra/">Extra</a>
                <span class="rating rated-8">x</span></p>
              <time datetime="2026-08-02T00:00:00Z"></time>
            </section>
            <section class="activity-row">
              <p class="activity-summary">ada watched <a href="/film/old/">Old</a></p>
              <time datetime="2025-01-01T00:00:00Z"></time>
            </section>
            """,
            url,
        )

    monkeypatch.setattr("app.services.batch_year.scrape_diary_year", lambda *a, **k: (_ for _ in ()).throw(AssertionError("rescrape")))
    result = _run(tmp_path, monkeypatch, seeds=["watchthemengo"], fetch=fetch, activity_fallback=True)
    assert result["rows"][0]["status"] == "diary_not_used"
    assert result["rows"][0]["entry_count"] == 2
    stored = json.loads((tmp_path / "store" / "2026" / "watchthemengo.json").read_text(encoding="utf-8"))
    assert [row["slug"] for row in stored["entries"]] == ["already", "extra"]
    assert stored["entries"][1]["logged_via"] == "activity"
    assert "UTC" in stored["coverage"]["accuracy"]


def test_one_user_at_a_time_and_posters_join_every_entry(tmp_path, monkeypatch):
    sleeps: list[float] = []
    resolver = _Resolver()
    seen: list[str] = []

    def fake_scrape(username, year, **_kwargs):
        seen.append(username)
        entries = [_entry("shared", date=f"2026-03-{i+1:02d}") for i in range(6)]
        return _payload(username, entries)

    monkeypatch.setattr("app.services.batch_year.scrape_diary_year", fake_scrape)
    result = _run(
        tmp_path,
        monkeypatch,
        sleeper=sleeps.append,
        user_delay=1.5,
        page_delay=0.25,
        resolver=resolver,
        read_followers_fn=lambda seed, **_k: {"followers": ["pal"], "reported_count": 1, "pages": [{}]},
    )
    assert seen == ["semihmutsuz", "pal"]
    assert sleeps == [1.5]
    assert resolver.calls == ["shared"]
    assert resolver.closed is True
    for name in ("semihmutsuz", "pal"):
        stored = json.loads((tmp_path / "store" / "2026" / f"{name}.json").read_text(encoding="utf-8"))
        assert len(stored["entries"]) == 6
        assert {row["poster_url"] for row in stored["entries"]} == {"https://a.ltrbxd.com/shared.jpg"}
        assert stored["entries"][0]["poster_source"] == "letterboxd"
        assert stored["entries"][0]["runtime"] == 100
        assert stored["entries"][0]["directors"] == ["Director"]
        assert stored["stats"]["top_rated"][0]["poster_url"] == "https://a.ltrbxd.com/shared.jpg"
    index = json.loads((tmp_path / "store" / "2026" / "index.json").read_text(encoding="utf-8"))
    assert index["seed"] == "semihmutsuz"
    assert index["followers"] == ["pal"]
    assert result["rows"][0]["status"] == "ok"


def test_dry_run_prints_counts_and_writes_nothing(tmp_path, monkeypatch, capsys):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path / "store"))
    write_stored_year(_payload("semihmutsuz", [_entry("heat")]))
    (tmp_path / "posters.json").write_text(json.dumps({"heat": "https://a.ltrbxd.com/heat.jpg"}), encoding="utf-8")

    def upsert(*_a, **_k):
        raise AssertionError("dry-run wrote")

    result = _run(
        tmp_path,
        monkeypatch,
        dry_run=True,
        include_waitlist=True,
        load_waitlist=lambda: ["semihmutsuz", "newbie"],
        read_followers_fn=lambda seed, **_k: {"followers": ["pal"], "reported_count": 1, "pages": [{}, {}]},
        upsert_rows=upsert,
        poster_cache=tmp_path / "posters.json",
    )
    text = capsys.readouterr().out
    assert result["dry_run"] is True
    assert result["targets"] == ["semihmutsuz", "newbie", "pal"]
    assert "targets 3" in text
    assert "fresh diary skip" in text or "fresh skip 1" in text
    assert "unique films in stored diaries 1" in text
    assert "poster cache hits 1" in text
    assert "poster fetches 0" in text
    assert "to scrape 2" in text
    assert not (tmp_path / "checkpoint.json").exists()
    assert not (tmp_path / "report.json").exists()
    assert not (tmp_path / "store" / "2026" / "newbie.json").exists()


def test_checkpoint_resumes_without_rereading_followers(tmp_path, monkeypatch):
    paths = _paths(tmp_path)
    paths["checkpoint"].write_text(json.dumps({
        "version": 1,
        "year": 2026,
        "seeds": ["semihmutsuz"],
        "include_waitlist": False,
        "followers": {"semihmutsuz": {"usernames": ["pal"], "pages": 3, "reported_count": 1}},
        "done": {"semihmutsuz": {
            "status": "private_or_missing",
            "reason": "private",
            "entry_count": 0,
            "finished_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        }},
    }), encoding="utf-8")
    seen: list[str] = []

    def reader(*_a, **_k):
        raise AssertionError("followers were read again")

    def fake_scrape(username, year, **_kwargs):
        seen.append(username)
        return _payload(username, [_entry(f"film-{i}", date=f"2026-04-{i+1:02d}") for i in range(6)])

    monkeypatch.setattr("app.services.batch_year.scrape_diary_year", fake_scrape)
    result = _run(tmp_path, monkeypatch, read_followers_fn=reader, **paths)
    assert seen == ["pal"]
    statuses = {row["username"]: row["status"] for row in result["rows"]}
    assert statuses == {"semihmutsuz": "private_or_missing", "pal": "ok"}


def test_batch_upsert_keeps_null_rating_and_needs_rescrape_flag(tmp_path, monkeypatch):
    saved: list[tuple] = []
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path / "store"))
    body = _payload("semihmutsuz", [_entry("heat", rating=None), _entry("fargo", rating=4.0, date="2026-02-02")])
    body["needs_rescrape"] = True
    write_stored_year(body)

    def explode(*_a, **_k):
        raise AssertionError("diary was scraped")

    monkeypatch.setattr("app.services.batch_year.scrape_diary_year", explode)
    _run(
        tmp_path,
        monkeypatch,
        store="supabase",
        load_wraps=lambda _year: {},
        upsert_rows=lambda table, rows, on_conflict: saved.append((table, rows, on_conflict)) or True,
    )
    wrap = next(call[1][0] for call in saved if call[0] == "year_wrapped")
    assert wrap["status"] == "needs_rescrape"
    assert [row["rating"] for row in wrap["payload"]["entries"]] == [None, 4.0]
    assert wrap["payload"]["needs_rescrape"] is True


def test_failed_upsert_does_not_replace_a_good_payload(tmp_path, monkeypatch):
    saved: list[tuple] = []
    previous = _payload("semihmutsuz", [_entry("heat", rating=2.5)])

    def blocked(username, year, **_kwargs):
        raise DiaryYearError("scrape_blocked", "challenged")

    monkeypatch.setattr("app.services.batch_year.scrape_diary_year", blocked)
    result = _run(
        tmp_path,
        monkeypatch,
        store="supabase",
        load_wraps=lambda year: {
            "semihmutsuz": {
                "username": "semihmutsuz",
                "year": year,
                "payload": previous,
                "stats": previous["stats"],
                "entry_count": 1,
                "status": "ok",
                "source": "diary_html",
            }
        },
        upsert_rows=lambda table, rows, on_conflict: saved.append((table, rows, on_conflict)) or True,
    )
    assert result["rows"][0]["status"] == "scrape_blocked"
    assert "needs_rescrape=1" in result["summary"]
    wrap = next(call[1][0] for call in saved if call[0] == "year_wrapped")
    assert wrap["payload"]["entries"][0]["slug"] == "heat"
    assert wrap["payload"]["entries"][0]["rating"] == 2.5
    assert wrap["status"] == "needs_rescrape"
    assert wrap["last_error"]
    assert wrap["entry_count"] == 1


def test_store_flag_chooses_json_or_supabase(tmp_path, monkeypatch):
    saved: list[tuple] = []

    def fake_scrape(username, year, **_kwargs):
        return _payload(username, [_entry(f"film-{i}", date=f"2026-05-{i+1:02d}") for i in range(6)])

    monkeypatch.setattr("app.services.batch_year.scrape_diary_year", fake_scrape)
    _run(tmp_path, monkeypatch, store="supabase", upsert_rows=lambda table, rows, on_conflict: saved.append((table, rows, on_conflict)) or True)
    assert not (tmp_path / "store" / "2026" / "semihmutsuz.json").exists()
    work = tmp_path / "store" / "_batch" / "payloads" / "2026" / "semihmutsuz.json"
    assert work.is_file()
    tables = [call[0] for call in saved]
    assert "films" in tables
    assert "year_wrapped" in tables
    wrap = next(call[1][0] for call in saved if call[0] == "year_wrapped")
    assert wrap["status"] == "ok"
    assert wrap["username"] == "semihmutsuz"
    assert wrap["payload"]["entries"][0]["poster_url"].endswith("/film-0.jpg")

    saved.clear()

    def refuse(*_a, **_k):
        raise AssertionError("supabase write")

    _run(tmp_path, monkeypatch, store="json", upsert_rows=refuse)
    assert (tmp_path / "store" / "2026" / "semihmutsuz.json").is_file()


def test_partial_diary_is_not_stored_as_a_full_year(tmp_path, monkeypatch):
    def fake_scrape(username, year, **_kwargs):
        payload = _payload(username, [_entry("heat")])
        payload["coverage"] = {"source": "diary_html", "partial": True, "diary_entries": 1}
        return payload

    monkeypatch.setattr("app.services.batch_year.scrape_diary_year", fake_scrape)
    result = _run(tmp_path, monkeypatch)
    assert result["rows"][0]["status"] == "partial"
    assert not (tmp_path / "store" / "2026" / "semihmutsuz.json").exists()


def test_blocked_retries_once_then_private_is_classified(tmp_path, monkeypatch):
    sleeps: list[float] = []
    calls = {"n": 0}

    def flaky(username, year, **_kwargs):
        calls["n"] += 1
        if calls["n"] == 1:
            raise DiaryYearError("scrape_blocked", "challenged")
        return _payload(username, [])

    monkeypatch.setattr("app.services.batch_year.scrape_diary_year", flaky)
    payload, error = scrape_with_backoff(
        "semihmutsuz",
        2026,
        fetch=lambda url, timeout: _page("", url),
        sleeper=sleeps.append,
        page_delay=0,
        deadline_seconds=30,
        retry_delay=90,
    )
    assert error is None and payload is not None
    assert sleeps == [90]
    assert calls["n"] == 2

    from app.services import diary_year

    def fetch(url: str, _timeout: int) -> FetchedPage:
        return _page("<html><title>Letterboxd</title><body>This profile is private</body></html>", url)

    monkeypatch.setattr("app.services.batch_year.scrape_diary_year", diary_year.scrape_diary_year)
    result = _run(tmp_path, monkeypatch, fetch=fetch)
    assert result["rows"][0]["status"] == "private_or_missing"


def test_index_appends_and_keeps_existing_order(tmp_path, monkeypatch):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path))
    for name in ("semihmutsuz", "old", "new"):
        write_stored_year(_payload(name, []))
    index = tmp_path / "2026" / "index.json"
    index.write_text(json.dumps({
        "seed": "semihmutsuz",
        "year": 2026,
        "followers": ["old"],
    }), encoding="utf-8")
    rebuild_index(2026, "semihmutsuz")
    stored = json.loads(index.read_text(encoding="utf-8"))
    assert stored["seed"] == "semihmutsuz"
    assert stored["followers"] == ["old", "new"]


def test_migration_declares_public_read_and_ops_writes():
    sql = Path(__file__).resolve().parents[1].joinpath("migrations", "014_films_and_year_wrapped.sql").read_text(encoding="utf-8")
    assert "create table if not exists films" in sql
    assert "create table if not exists year_wrapped" in sql
    assert "primary key (username, year)" in sql
    assert "ops@movieswrapped.internal" in sql
    assert 'for select to anon, authenticated' in sql
    assert "diary_not_used" in sql
    assert "Do not run it from the app" in sql


def test_cli_dry_run_flag(monkeypatch):
    monkeypatch.setattr(
        "app.services.batch_year.run_batch",
        lambda **kwargs: {"dry_run": True, "rows": []},
    )
    assert main(["--seeds", "semihmutsuz", "--dry-run", "--store", "json"]) == 0


def test_cli_without_any_targets_exits_2(capsys):
    assert main([]) == 2
    assert "no_targets" in capsys.readouterr().out


def test_listed_users_are_fetched_without_reading_followers(tmp_path, monkeypatch):
    seen: list[str] = []

    def reader(*_a, **_k):
        raise AssertionError("followers were read for a listed user")

    def fake_scrape(username, year, **_kwargs):
        seen.append(username)
        return _payload(username, [_entry(f"film-{i}", date=f"2026-04-{i+1:02d}") for i in range(6)])

    monkeypatch.setattr("app.services.batch_year.scrape_diary_year", fake_scrape)
    result = _run(tmp_path, monkeypatch, seeds=[], users=["Alice", "@bob", "alice", "not a name"], read_followers_fn=reader)
    assert seen == ["alice", "bob"]
    assert {row["username"] for row in result["rows"]} == {"alice", "bob"}


def test_users_file_reads_plain_lines_and_csv_first_column(tmp_path):
    from app.services.batch_year import read_users_file

    path = tmp_path / "signups.csv"
    path.write_text("username,email\nAlice,a@x.com\n\n@bob,b@x.com\nalice,dup@x.com\n", encoding="utf-8")
    assert read_users_file(path) == ["alice", "bob"]


def test_cli_passes_users_file_to_the_batch(tmp_path, monkeypatch):
    path = tmp_path / "signups.txt"
    path.write_text("carol\ndave\n", encoding="utf-8")
    captured = {}

    def fake_run(**kwargs):
        captured.update(kwargs)
        return {"dry_run": True, "rows": []}

    monkeypatch.setattr("app.services.batch_year.run_batch", fake_run)
    assert main(["--users-file", str(path), "--users", "erin", "--dry-run", "--store", "json"]) == 0
    assert captured["seeds"] == []
    assert captured["users"] == ["erin", "carol", "dave"]
    assert captured["page_delay"] == 4.0
    assert captured["user_delay"] == 6.0


def test_dry_run_prints_follower_read_failures(tmp_path, monkeypatch, capsys):
    def reader(seed, **_k):
        raise DiaryYearError("scrape_blocked", f"Could not read the followers list at /{seed}/followers/page/2/.")

    result = _run(tmp_path, monkeypatch, dry_run=True, read_followers_fn=reader)
    text = capsys.readouterr().out
    assert result["follower_errors"][0]["code"] == "scrape_blocked"
    assert "FOLLOWERS FAILED for semihmutsuz: scrape_blocked" in text


def test_chrome131_fetch_drops_cookies_and_raises_a_retryable_error_on_network_failure(monkeypatch):
    from app.services import follower_refresh

    class _Cookies:
        def __init__(self):
            self.cleared = 0

        def clear(self):
            self.cleared += 1

    class _Response:
        def __init__(self):
            self.status_code = 200
            self.text = "<html><title>ok</title></html>"
            self.headers = {"content-type": "text/html"}

    class _Session:
        def __init__(self):
            self.cookies = _Cookies()
            self.calls = 0

        def get(self, url, timeout):
            self.calls += 1
            if self.calls == 2:
                raise TimeoutError("Operation timed out after 12006 milliseconds")
            return _Response()

    session = _Session()
    monkeypatch.setattr(follower_refresh, "_chrome", session)
    assert follower_refresh.chrome131_fetch("https://letterboxd.com/a/", 20).status_code == 200
    with pytest.raises(DiaryYearError) as caught:
        follower_refresh.chrome131_fetch("https://letterboxd.com/a/page/2/", 20)
    assert caught.value.code == "network_error"
    assert "TimeoutError" in caught.value.message
    assert session.cookies.cleared == 2


def test_a_network_error_mid_run_is_retried_not_a_crash(tmp_path, monkeypatch):
    calls: list[str] = []

    def flaky_scrape(username, year, **_kwargs):
        calls.append(username)
        if len(calls) == 1:
            raise DiaryYearError("network_error", "Network error fetching diary page 2: Timeout")
        return _payload(username, [_entry(f"film-{i}", date=f"2026-04-{i+1:02d}") for i in range(6)])

    monkeypatch.setattr("app.services.batch_year.scrape_diary_year", flaky_scrape)
    result = _run(tmp_path, monkeypatch, seeds=[], users=["alice", "bob"])
    assert calls == ["alice", "alice", "bob"]
    assert {row["username"]: row["status"] for row in result["rows"]} == {"alice": "ok", "bob": "ok"}


def test_enrich_films_falls_back_to_tmdb_when_year_matches(tmp_path):
    from app.services.batch_year import enrich_films

    class _EmptyResolver:
        stats = {"fetched": 0, "cache_hits": 0, "not_found": 0, "no_poster": 0, "failed": 0}

        def resolve(self, slug: str):
            self.stats["no_poster"] += 1
            return None

        def close(self):
            pass

    meta: dict = {}
    meta_path = tmp_path / "film_meta.json"
    enrich_films(
        {"heat": {"title": "Heat", "year": 1995}},
        meta=meta,
        meta_path=meta_path,
        resolver=_EmptyResolver(),
        enrich_film=lambda *a: {
            "tmdb_fetched": True,
            "tmdb_id": 949,
            "runtime": 170,
            "directors": ["Michael Mann"],
            "cast": ["Al Pacino"],
            "genres": ["Crime"],
            "tmdb_poster": "https://image.tmdb.org/t/p/w342/heat.jpg",
            "tmdb_year": "1995-12-15",
        },
        force=False,
    )
    assert meta["heat"]["poster_url"] == "https://image.tmdb.org/t/p/w342/heat.jpg"
    assert meta["heat"]["poster_source"] == "tmdb"
    assert meta["heat"]["tmdb_id"] == 949
    assert meta["heat"]["runtime"] == 170


def test_enrich_films_skips_tmdb_fallback_when_year_mismatches(tmp_path):
    from app.services.batch_year import enrich_films

    class _EmptyResolver:
        stats = {"fetched": 0, "cache_hits": 0, "not_found": 0, "no_poster": 0, "failed": 0}

        def resolve(self, slug: str):
            self.stats["no_poster"] += 1
            return None

        def close(self):
            pass

    meta: dict = {}
    meta_path = tmp_path / "film_meta.json"
    enrich_films(
        {"the-oak-2015": {"title": "The Oak", "year": 2015}},
        meta=meta,
        meta_path=meta_path,
        resolver=_EmptyResolver(),
        enrich_film=lambda *a: {
            "tmdb_fetched": True,
            "tmdb_id": 1,
            "runtime": 90,
            "directors": [],
            "cast": [],
            "genres": [],
            "tmdb_poster": "https://image.tmdb.org/t/p/w342/tree.jpg",
            "tmdb_year": "2018-01-01",
        },
        force=False,
    )
    assert meta["the-oak-2015"]["poster_url"] is None
    assert meta["the-oak-2015"]["poster_source"] is None
    assert meta["the-oak-2015"]["tmdb_id"] == 1


def test_poster_line_counts_sources_and_warns_when_blocked():
    from app.services.batch_year import _format_posters

    films = {"heat": {}, "fargo": {}, "alien": {}}
    meta = {
        "heat": {"poster_url": "https://a.ltrbxd.com/heat.jpg", "poster_source": "letterboxd"},
        "fargo": {"poster_url": "https://image.tmdb.org/t/p/w342/fargo.jpg", "poster_source": "tmdb"},
        "alien": {"poster_url": None, "poster_source": None},
    }
    clean = _format_posters(films, meta, {"poster_blocked": False})
    assert clean == "posters: letterboxd=1, tmdb=1, none=1"
    blocked = _format_posters(films, meta, {"poster_blocked": True})
    assert "WARNING: Letterboxd blocked" in blocked


class _PosterAuditNoPoster:
    stats = {"fetched": 0, "cache_hits": 0, "not_found": 0, "no_poster": 0, "failed": 0}

    def resolve(self, slug: str):
        self.stats["no_poster"] += 1
        return None

    def close(self):
        pass


class _PosterAuditBlocked(_PosterAuditNoPoster):
    def resolve(self, slug: str):
        from app.services.letterboxd_posters import LetterboxdBlocked
        raise LetterboxdBlocked("blocked")


def _tmdb_says_none(*a):
    return {"tmdb_fetched": True, "tmdb_id": 7, "runtime": 90, "directors": [], "cast": [], "genres": [], "tmdb_poster": None, "tmdb_year": None}


def test_enrich_films_drops_old_tmdb_poster_when_new_lookup_finds_none(tmp_path):
    """29 Dec poster audit: a stored TMDB poster was carried forward after Letterboxd and TMDB both said no."""
    from app.services.batch_year import enrich_films

    meta = {"sodoma": {"poster_url": "https://image.tmdb.org/t/p/w342/wrong.jpg", "poster_source": "tmdb", "year": 1970}}
    enrich_films({"sodoma": {"title": "Sodoma", "year": 1970}}, meta=meta, meta_path=tmp_path / "m.json",
                 resolver=_PosterAuditNoPoster(), enrich_film=_tmdb_says_none, force=True)
    assert meta["sodoma"]["poster_url"] is None
    assert meta["sodoma"]["poster_source"] is None


def test_enrich_films_keeps_tmdb_poster_when_letterboxd_is_blocked(tmp_path):
    from app.services.batch_year import enrich_films

    url = "https://image.tmdb.org/t/p/w342/ok.jpg"
    meta = {"heat": {"poster_url": url, "poster_source": "tmdb", "year": 1995, "tmdb_fetched": True}}
    enrich_films({"heat": {"title": "Heat", "year": 1995}}, meta=meta, meta_path=tmp_path / "m.json",
                 resolver=_PosterAuditBlocked(), enrich_film=_tmdb_says_none, force=False)
    assert meta["heat"]["poster_url"] == url


def test_enrich_films_never_restores_cleared_tmdb_posters(tmp_path):
    """blank-2023, nesting-2, singularity-2025, the-tree-2015 were cleared on 25 Dec and came back."""
    from app.services.batch_year import enrich_films

    meta = {"nesting-2": {"poster_url": None, "tmdb_fetched": True, "tmdb_poster": "https://image.tmdb.org/t/p/w342/n.jpg",
                          "tmdb_year": "2024-05-01", "year": 2024}}
    enrich_films({"nesting-2": {"title": "Nesting 2", "year": 2024}}, meta=meta, meta_path=tmp_path / "m.json",
                 resolver=_PosterAuditNoPoster(), enrich_film=_tmdb_says_none, force=False)
    assert meta["nesting-2"]["poster_url"] is None


def test_enrich_films_letterboxd_poster_replaces_tmdb(tmp_path):
    from app.services.batch_year import enrich_films

    class _Found(_PosterAuditNoPoster):
        def resolve(self, slug):
            return "https://a.ltrbxd.com/resized/film-poster/1/2/3/sodoma-0-230-0-345-crop.jpg"

    meta = {"sodoma": {"poster_url": "https://image.tmdb.org/t/p/w342/wrong.jpg", "poster_source": "tmdb", "year": 1970}}
    enrich_films({"sodoma": {"title": "Sodoma", "year": 1970}}, meta=meta, meta_path=tmp_path / "m.json",
                 resolver=_Found(), enrich_film=_tmdb_says_none, force=True)
    assert meta["sodoma"]["poster_source"] == "letterboxd"
