"""Waitlist teaser: an exact count of this year's diary logs, or no number."""

from __future__ import annotations

import json
from unittest.mock import patch

import pytest
from httpx import ASGITransport, AsyncClient

from app.services.diary_year import (
    RSS_FEED_CAP,
    RSS_FEED_CAP_OLD,
    DiaryYearError,
    FetchedPage,
    clear_diary_year_state,
    get_year_teaser,
)

ITEM = (
    "<item><title>{title}, 2026</title><link>https://letterboxd.com/u/film/{slug}/</link>"
    "<letterboxd:watchedDate>{watch}</letterboxd:watchedDate>"
    "<letterboxd:filmTitle>{title}</letterboxd:filmTitle></item>"
)


def _rss(items: list[tuple[str, str]]) -> str:
    body = "".join(ITEM.format(title=t, slug=t.lower(), watch=w) for t, w in items)
    return (
        "<?xml version='1.0' encoding='utf-8'?>"
        '<rss version="2.0" xmlns:letterboxd="https://letterboxd.com">'
        f"<channel><title>u</title>{body}</channel></rss>"
    )


def _page(text: str, status: int = 200, url: str = "https://letterboxd.com/u/rss/") -> FetchedPage:
    return FetchedPage(status_code=status, text=text, headers={}, elapsed_ms=5, fetcher="test", url=url)


@pytest.fixture(autouse=True)
def _clean(tmp_path, monkeypatch):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path))
    clear_diary_year_state()
    yield
    clear_diary_year_state()


def test_counts_only_this_year_and_is_exact_when_feed_reaches_last_year():
    rss = _rss([("Heat", "2026-03-01"), ("Alien", "2026-01-05"), ("Old", "2025-12-30")])
    result = get_year_teaser("someone", 2026, fetch=lambda url, _t: _page(rss, url=url))
    assert result["film_count"] == 2
    assert result["capped"] is False
    assert result["source"] == "rss"


PROFILE = (
    '<h4 class="profile-statistic"><a><span class="value">1,842</span><span class="definition">Films</span></a></h4>'
    '<h4 class="profile-statistic"><a><span class="value">1,063</span><span class="definition">This year</span></a></h4>'
)
LIST_ITEM = "<item><title>A list</title><link>https://letterboxd.com/u/list/a/</link></item>"
CHALLENGE = "<html><head><title>Just a moment...</title></head><body>cdn-cgi/challenge</body></html>"


def _site(rss, profile=None, calls=None):
    """Serve the feed, and the profile page as (text, status) or an exception."""
    def fetch(url, _t):
        if calls is not None:
            calls.append(url)
        if url.endswith("/rss/"):
            return _page(rss, url=url)
        if isinstance(profile, Exception):
            raise profile
        assert profile is not None, "profile page must not be requested"
        return _page(profile[0], profile[1], url)
    return fetch


def _films(count):
    return [(f"F{i}", "2026-06-01") for i in range(count)]


@pytest.fixture
def in_2026(monkeypatch):
    monkeypatch.setattr("app.services.diary_year._current_year", lambda: 2026)


@pytest.mark.parametrize("count", [RSS_FEED_CAP, RSS_FEED_CAP_OLD])
def test_full_feed_uses_the_exact_profile_count(in_2026, count):
    result = get_year_teaser("heavy", 2026, fetch=_site(_rss(_films(count)), (PROFILE, 200)))
    assert (result["film_count"], result["capped"], result["source"]) == (1063, False, "profile")


@pytest.mark.parametrize("profile", [(CHALLENGE, 403), ("<html></html>", 200), TimeoutError("slow")])
def test_full_feed_without_a_profile_count_gives_no_number(in_2026, profile):
    result = get_year_teaser("heavy", 2026, fetch=_site(_rss(_films(RSS_FEED_CAP)), profile))
    assert result["ok"] is True
    assert result["film_count"] is None
    assert result["capped"] is True


def test_profile_count_is_not_used_once_the_year_is_over(monkeypatch):
    monkeypatch.setattr("app.services.diary_year._current_year", lambda: 2027)
    calls = []
    result = get_year_teaser("heavy", 2026, fetch=_site(_rss(_films(RSS_FEED_CAP)), calls=calls))
    assert result["film_count"] is None
    assert calls == ["https://letterboxd.com/heavy/rss/"]


@pytest.mark.parametrize("count", [0, 1, RSS_FEED_CAP - 1, 31])
def test_feed_that_is_not_full_is_exact_and_lists_do_not_count(count):
    rss = _rss(_films(count)).replace("</channel>", LIST_ITEM * 10 + "</channel>")
    result = get_year_teaser("light", 2026, fetch=_site(rss))
    assert (result["film_count"], result["capped"], result["source"]) == (count, False, "rss")


def test_unknown_profile_is_user_not_found():
    with pytest.raises(DiaryYearError) as err:
        get_year_teaser("nobody", 2026, fetch=lambda url, _t: _page("<html><title>Page not found</title></html>", 404, url))
    assert err.value.code == "user_not_found"


def test_blocked_feed_is_teaser_unavailable_not_an_empty_diary():
    challenge = "<html><head><title>Just a moment...</title></head><body>cdn-cgi/challenge</body></html>"
    with pytest.raises(DiaryYearError) as err:
        get_year_teaser("someone", 2026, fetch=lambda url, _t: _page(challenge, 403, url))
    assert err.value.code == "teaser_unavailable"


def test_second_call_is_served_from_cache():
    calls = []

    def fetch(url, _t):
        calls.append(url)
        return _page(_rss([("Heat", "2026-03-01"), ("Old", "2025-01-01")]), url=url)

    get_year_teaser("someone", 2026, fetch=fetch)
    get_year_teaser("someone", 2026, fetch=fetch)
    assert calls == ["https://letterboxd.com/someone/rss/"]


def test_stored_full_diary_gives_exact_count_without_fetching(tmp_path):
    folder = tmp_path / "2026"
    folder.mkdir()
    (folder / "fan.json").write_text(json.dumps({
        "ok": True, "source": "diary_html", "username": "fan", "year": 2026,
        "coverage": {"partial": False}, "stats": {"entry_count": 212}, "entries": [],
    }))

    def fetch(*_args):
        raise AssertionError("must not fetch when a full diary is stored")

    result = get_year_teaser("fan", 2026, fetch=fetch)
    assert result == {"ok": True, "username": "fan", "year": 2026, "film_count": 212, "capped": False, "source": "stored"}


@pytest.fixture
async def client():
    with patch.dict("os.environ", {"TMDB_API_KEY": "test-key"}):
        from app.main import create_app

        transport = ASGITransport(app=create_app())
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac


@pytest.mark.asyncio
async def test_route_returns_the_count(client):
    payload = {"ok": True, "username": "someone", "year": 2026, "film_count": 47, "capped": False, "source": "rss"}
    with patch("app.routes.diary_year.get_year_teaser", return_value=payload):
        resp = await client.get("/api/year-teaser", params={"username": "@Someone"})
    assert resp.status_code == 200
    assert resp.json()["film_count"] == 47


@pytest.mark.asyncio
async def test_route_rejects_a_bad_username(client):
    resp = await client.get("/api/year-teaser", params={"username": "not a name!"})
    assert resp.status_code == 400


@pytest.mark.asyncio
@pytest.mark.parametrize("code,status", [("user_not_found", 404), ("teaser_unavailable", 503)])
async def test_route_maps_errors(client, code, status):
    def explode(*_args, **_kwargs):
        raise DiaryYearError(code, "nope")

    with patch("app.routes.diary_year.get_year_teaser", side_effect=explode):
        resp = await client.get("/api/year-teaser", params={"username": "someone"})
    assert resp.status_code == status
    assert resp.json()["error_code"] == code


@pytest.mark.asyncio
async def test_route_is_rate_limited(client):
    payload = {"ok": True, "username": "someone", "year": 2026, "film_count": 1, "capped": False, "source": "rss"}
    with patch("app.routes.diary_year.get_year_teaser", return_value=payload):
        codes = [(await client.get("/api/year-teaser", params={"username": "someone"})).status_code for _ in range(21)]
    assert codes[:20] == [200] * 20
    assert codes[20] == 429


@pytest.mark.asyncio
async def test_route_reports_what_letterboxd_answered(client):
    def explode(*_args, **_kwargs):
        raise DiaryYearError("teaser_unavailable", "nope", {"attempts": [{"http_status": 403, "page_title": "Just a moment..."}]})

    with patch("app.routes.diary_year.get_year_teaser", side_effect=explode):
        resp = await client.get("/api/year-teaser", params={"username": "someone"})
    body = resp.json()
    assert resp.status_code == 503
    assert body["letterboxd_status"] == 403
    assert body["letterboxd_title"] == "Just a moment..."
