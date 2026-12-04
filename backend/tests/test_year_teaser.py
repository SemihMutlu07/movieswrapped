"""Waitlist teaser: count this year's diary logs from the profile RSS."""

from __future__ import annotations

import json
from unittest.mock import patch

import pytest
from httpx import ASGITransport, AsyncClient

from app.services.diary_year import (
    RSS_FEED_CAP,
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


def test_full_feed_of_this_year_is_capped():
    items = [(f"F{i}", "2026-06-01") for i in range(RSS_FEED_CAP)]
    result = get_year_teaser("heavy", 2026, fetch=lambda url, _t: _page(_rss(items), url=url))
    assert result["film_count"] == RSS_FEED_CAP
    assert result["capped"] is True


def test_full_feed_that_reaches_last_year_is_not_capped():
    items = [(f"F{i}", "2026-06-01") for i in range(RSS_FEED_CAP - 1)] + [("Old", "2025-12-31")]
    result = get_year_teaser("steady", 2026, fetch=lambda url, _t: _page(_rss(items), url=url))
    assert result["film_count"] == RSS_FEED_CAP - 1
    assert result["capped"] is False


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
