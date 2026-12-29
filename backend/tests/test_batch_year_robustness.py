"""Batch year robustness: stop on blocks, save as it goes, reject incomplete diaries."""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone

import pytest

from app.services import batch_year
from app.services.batch_year import MAX_FAILURES_IN_A_ROW, main, scrape_with_backoff
from app.services.diary_year import DiaryYearError
from app.services.letterboxd_posters import LetterboxdBlocked, PosterResolver
from tests.test_batch_year import _entry, _page, _payload, _Resolver, _run
from tests.test_diary_year import _row


def _full(username, prefix="film"):
    return _payload(username, [_entry(f"{prefix}-{i}", date=f"2026-03-{i + 1:02d}") for i in range(6)])


def _diary_html(slug, pages=1):
    links = "".join(f'<a href="#">{n}</a>' for n in range(2, pages + 1))
    row = _row(slug, slug, "2026-02-01", 8, rewatch=False)
    return f'<html><title>Diary</title><table>{row}</table><div class="paginate-pages">{links}</div></html>'


def _scrape(fetch, sleeps=None):
    return scrape_with_backoff(
        "ada", 2026, fetch=fetch, sleeper=(sleeps if sleeps is not None else []).append,
        page_delay=4, deadline_seconds=60, retry_delay=90,
    )


@pytest.mark.parametrize("code", ["scrape_blocked", "rate_limited", "network_error"])
def test_repeated_failures_stop_the_run_and_keep_finished_users(tmp_path, monkeypatch, code):
    seen = []

    def scrape(username, year, **_k):
        seen.append(username)
        if username == "good":
            return _full(username)
        raise DiaryYearError(code, "nope")

    monkeypatch.setattr(batch_year, "scrape_diary_year", scrape)
    resolver = _Resolver()
    saved = []
    users = ["good", "a", "b", "c", "d", "e"]
    result = _run(tmp_path, monkeypatch, seeds=[], users=users, store="both", resolver=resolver,
                  load_wraps=lambda _y: {}, upsert_rows=lambda t, rows, _c: saved.append((t, rows)) or True)

    assert list(dict.fromkeys(seen)) == users[: 1 + MAX_FAILURES_IN_A_ROW]
    assert result["not_attempted"] == ["d", "e"]
    assert resolver.calls == []
    assert "STOPPED EARLY" in result["summary"]
    assert "FAILED (3)" in result["summary"]
    report = json.loads((tmp_path / "report.json").read_text())
    assert report["stopped"] and report["failed"] == ["a", "b", "c"]
    assert [rows[0]["username"] for t, rows in saved if t == "year_wrapped"][0] == "good"
    done = json.loads((tmp_path / "checkpoint.json").read_text())["done"]
    assert "finished_at" not in done["a"] and "d" not in done

    seen.clear()
    monkeypatch.setattr(batch_year, "scrape_diary_year", lambda u, y, **_k: seen.append(u) or _full(u))
    again = _run(tmp_path, monkeypatch, seeds=[], users=users)
    assert seen == ["a", "b", "c", "d", "e"]
    assert again["stopped"] is None


def test_old_blocked_checkpoint_is_retried(tmp_path, monkeypatch):
    (tmp_path / "checkpoint.json").write_text(json.dumps({
        "version": 1, "year": 2026, "seeds": [], "include_waitlist": False, "users": ["ada"], "followers": {},
        "done": {"ada": {"status": "scrape_blocked", "finished_at": batch_year._now()}},
    }))
    monkeypatch.setattr(batch_year, "scrape_diary_year", lambda u, y, **_k: _full(u))
    assert _run(tmp_path, monkeypatch, seeds=[], users=["ada"])["rows"][0]["status"] == "ok"


def test_progress_reaches_supabase_before_the_run_ends(tmp_path, monkeypatch):
    monkeypatch.setattr(batch_year, "SAVE_EVERY", 2)
    saved = []

    def scrape(username, year, **_k):
        if username == "c":
            raise KeyboardInterrupt
        return _full(username)

    monkeypatch.setattr(batch_year, "scrape_diary_year", scrape)
    with pytest.raises(KeyboardInterrupt):
        _run(tmp_path, monkeypatch, seeds=[], users=["a", "b", "c"], store="supabase", load_wraps=lambda _y: {},
             upsert_rows=lambda t, rows, _c: saved.append((t, rows)) or True)
    wraps = [rows[0] for t, rows in saved if t == "year_wrapped"]
    assert [w["username"] for w in wraps] == ["a", "b"]
    assert wraps[0]["payload"]["entries"][0]["poster_source"] == "letterboxd"

    seen = []
    monkeypatch.setattr(batch_year, "scrape_diary_year", lambda u, y, **_k: seen.append(u) or _full(u))
    _run(tmp_path, monkeypatch, seeds=[], users=["a", "b", "c"], store="supabase", load_wraps=lambda _y: {})
    assert seen == ["c"]


def test_repainting_posters_keeps_the_scrape_time(tmp_path, monkeypatch):
    stamp = (datetime.now(timezone.utc) - timedelta(hours=20)).strftime("%Y-%m-%dT%H:%M:%SZ")
    path = tmp_path / "store" / "2026" / "ada.json"
    path.parent.mkdir(parents=True)
    path.write_text(json.dumps({**_full("ada"), "generated_at": stamp}))
    _run(tmp_path, monkeypatch, seeds=[], users=["ada"], fresh_days=1)
    stored = json.loads(path.read_text())
    assert stored["entries"][0]["poster_url"]
    assert stored["generated_at"] == stamp


def test_server_error_is_not_an_empty_year():
    sleeps = []
    payload, error = _scrape(lambda url, _t: _page("oops", url, status=502), sleeps)
    assert payload is None and error.code == "network_error"
    assert sleeps == [90]


def test_rate_limit_backs_off_once():
    sleeps = []
    _, error = _scrape(lambda url, _t: _page("", url, status=429), sleeps)
    assert error.code == "rate_limited" and sleeps == [90]


@pytest.mark.parametrize("status,html", [(503, ""), (404, ""), (200, "<html></html>")])
def test_missing_later_page_is_not_a_full_diary(status, html):
    def fetch(url, _t):
        return _page(html, url, status=status) if "/page/2/" in url else _page(_diary_html("heat", 2), url)

    payload, error = _scrape(fetch)
    assert payload is None and error is not None


def test_complete_and_empty_diaries_still_pass():
    payload, error = _scrape(lambda url, _t: _page(_diary_html("fargo" if "/page/2/" in url else "heat", 2), url))
    assert error is None and len(payload["entries"]) == 2
    sleeps = []
    payload, error = _scrape(lambda url, _t: _page("<html><title>diary</title></html>", url), sleeps)
    assert error is None and payload["entries"] == []
    assert sleeps == [4]


def test_failed_follower_read_is_not_checkpointed(tmp_path, monkeypatch):
    def reader(seed, **_k):
        raise DiaryYearError("scrape_failed", "mismatch")

    monkeypatch.setattr(batch_year, "scrape_diary_year", lambda u, y, **_k: _full(u))
    result = _run(tmp_path, monkeypatch, read_followers_fn=reader)
    assert result["follower_errors"]
    assert json.loads((tmp_path / "checkpoint.json").read_text())["followers"] == {}


def test_blocked_activity_adds_nothing_and_is_retried(tmp_path, monkeypatch):
    monkeypatch.setattr(batch_year, "scrape_diary_year", lambda u, y, **_k: _payload(u, [_entry("heat")]))

    def fetch(url, _t):
        if url.endswith("/ada/"):
            return _page('<span class="value">40</span><span class="definition">Films</span>', url)
        if "/page/2/" in url:
            return _page("", url, status=429)
        return _page('<section class="activity-row"><p class="activity-summary">ada watched '
                     '<a href="/film/extra/">Extra</a></p><time datetime="2026-07-05T00:00:00Z"></time></section>', url)

    result = _run(tmp_path, monkeypatch, seeds=[], users=["ada"], fetch=fetch, activity_fallback=True)
    assert result["rows"][0]["entry_count"] == 1
    stored = json.loads((tmp_path / "store" / "2026" / "ada.json").read_text())
    assert batch_year._needs_network(stored, force=False, fresh=True, activity_fallback=True)


def test_rate_limited_poster_pages_stop_poster_fetching():
    calls = []
    inner = PosterResolver(fetch=lambda url, _t: calls.append(url) or _page("", url, status=429),
                           delay=0, sleeper=lambda _s: None)
    lookup = batch_year._BatchPosters(inner)
    with pytest.raises(LetterboxdBlocked):
        for i in range(20):
            lookup.resolve(f"film-{i}")
    assert lookup.blocked and len(calls) == 15


def test_cli_refuses_fast_rates_and_render(monkeypatch):
    monkeypatch.setattr(batch_year, "run_batch", lambda **_k: {"dry_run": True})
    with pytest.raises(SystemExit):
        main(["--users", "ada", "--page-delay", "0.5"])
    monkeypatch.setenv("RENDER", "true")
    with pytest.raises(SystemExit):
        main(["--users", "ada"])


def test_cli_fails_when_posters_were_blocked(monkeypatch):
    monkeypatch.setattr(batch_year, "run_batch", lambda **_k: {"rows": [], "enrich": {"poster_blocked": True}})
    assert main(["--users", "ada"]) == 1
