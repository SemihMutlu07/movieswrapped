"""Reviews listing parser and bounded fetcher. Uses saved HTML fixtures only."""

from __future__ import annotations

from pathlib import Path

import pytest

from app.services.diary_year import FetchedPage
from app.services.reviews import (
    MAX_REVIEW_PAGES,
    attach_reviews,
    fetch_reviews,
    parse_reviews_html,
)

FIXTURES = Path(__file__).resolve().parent / "fixtures"


def _fixture(name: str) -> str:
    return (FIXTURES / name).read_text(encoding="utf-8")


def _page(html: str, url: str = "https://letterboxd.com/ada/reviews/", status: int = 200) -> FetchedPage:
    return FetchedPage(
        status_code=status,
        text=html,
        headers={"content-type": "text/html"},
        elapsed_ms=5,
        fetcher="test",
        url=url,
    )


def test_parse_current_production_viewing_layout():
    reviews, last_page = parse_reviews_html(_fixture("reviews_production_viewing.html"))
    assert last_page == 1
    assert reviews == [
        {
            "title": "The Official Story",
            "slug": "the-official-story",
            "date": "2026-12-30",
            "rating": 3.0,
            "text": "A history lesson in a quiet house; it stayed with me.",
            "likes": 2,
        },
        {
            "title": "Fantastic Planet",
            "slug": "fantastic-planet",
            "date": "2026-12-29",
            "rating": 2.5,
            "text": "Strange, beautiful, and angry.",
            "likes": 7,
        },
    ]


def test_parse_page_extracts_title_rating_likes_text_and_date():
    reviews, last_page = parse_reviews_html(_fixture("reviews_page1.html"))
    assert last_page == 2
    assert reviews == [
        {
            "title": "Heat",
            "slug": "heat",
            "date": "2026-02-14",
            "rating": 4.5,
            "text": "Two men on opposite sides of the law.\nA city burns quietly.",
            "likes": 17,
        },
        {
            "title": "Fargo",
            "slug": "fargo",
            "date": "2026-03-02",
            "rating": 4.0,
            "text": "Snow, blood, and a wood chipper.",
            "likes": 3,
        },
    ]


def test_parse_page_allows_missing_rating_and_date():
    reviews, last_page = parse_reviews_html(_fixture("reviews_page2.html"))
    assert last_page == 2
    assert reviews == [
        {
            "title": "Parasite",
            "slug": "parasite",
            "date": None,
            "rating": None,
            "text": "A staircase is a class diagram.",
            "likes": 1204,
        }
    ]


def test_fetch_reviews_paginates_across_two_pages():
    calls: list[str] = []

    def fetch(url: str, _timeout: int) -> FetchedPage:
        calls.append(url)
        if "/page/2/" in url:
            return _page(_fixture("reviews_page2.html"), url)
        return _page(_fixture("reviews_page1.html"), url)

    sleeps: list[float] = []
    result = fetch_reviews("ada", fetch=fetch, sleeper=sleeps.append)
    assert result["status"] == "ok"
    assert result["page_count"] == 2
    assert [review["slug"] for review in result["reviews"]] == ["heat", "fargo", "parasite"]
    assert calls == [
        "https://letterboxd.com/ada/reviews/",
        "https://letterboxd.com/ada/reviews/page/2/",
    ]
    assert sleeps == [0.25]


def test_fetch_reviews_respects_page_and_review_caps():
    def fetch(url: str, _timeout: int) -> FetchedPage:
        return _page(_fixture("reviews_page1.html"), url)

    result = fetch_reviews("ada", fetch=fetch, sleeper=lambda _s: None, max_pages=1, max_reviews=1)
    assert len(result["reviews"]) == 1
    assert result["reviews"][0]["slug"] == "heat"
    assert MAX_REVIEW_PAGES == 2


def test_empty_listing_returns_empty_status():
    result = fetch_reviews("ada", fetch=lambda url, _t: _page("<html><body><section class=\"reviews\"></section></body></html>", url), sleeper=lambda _s: None)
    assert result["reviews"] == []
    assert result["status"] == "empty"
    assert result["page_count"] == 0


def test_blocked_listing_returns_empty_status_without_raising():
    def fetch(url: str, _timeout: int) -> FetchedPage:
        return _page(_fixture("reviews_blocked.html"), url, status=403)

    result = fetch_reviews("ada", fetch=fetch, sleeper=lambda _s: None)
    assert result["reviews"] == []
    assert result["status"] == "blocked"


def test_attach_reviews_adds_only_nonempty_reviews_and_records_status():
    payload = {
        "username": "ada",
        "entries": [{"slug": "heat", "reviewed": True}],
        "coverage": {"partial": False},
    }
    result = attach_reviews(
        payload,
        fetch=lambda url, _t: _page(_fixture("reviews_page1.html"), url),
        sleeper=lambda _s: None,
        max_pages=1,
    )
    assert [review["slug"] for review in result["reviews"]] == ["heat", "fargo"]
    assert result["coverage"]["reviews_status"] == "ok"
    assert result["coverage"]["reviews_count"] == 2


def test_attach_reviews_skips_users_without_reviews():
    payload = {
        "username": "ada",
        "entries": [{"slug": "heat", "reviewed": False}],
        "coverage": {"partial": False},
    }
    called = []

    def fetch(url: str, _timeout: int) -> FetchedPage:
        called.append(url)
        raise AssertionError("reviews listing should not be fetched")

    result = attach_reviews(payload, fetch=fetch, sleeper=lambda _s: None)
    assert called == []
    assert "reviews" not in result
    assert result["coverage"]["reviews_status"] == "skipped_no_reviews"


def test_attach_reviews_keeps_diary_on_blocked_listing():
    payload = {
        "username": "ada",
        "entries": [{"slug": "heat", "reviewed": True}],
        "coverage": {"partial": False},
    }
    result = attach_reviews(
        payload,
        fetch=lambda url, _t: _page(_fixture("reviews_blocked.html"), url, status=403),
        sleeper=lambda _s: None,
    )
    assert result["entries"] == [{"slug": "heat", "reviewed": True}]
    assert "reviews" not in result
    assert result["coverage"]["reviews_status"] == "blocked"
