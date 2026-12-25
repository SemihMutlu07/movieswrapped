"""Diary-year parser, pagination, cache, and the /api/year-wrapped route."""

from __future__ import annotations

import json
import threading
import time
from unittest.mock import AsyncMock, patch

import pytest
from httpx import ASGITransport, AsyncClient

from app.security import reset_rate_limits
from app.services.diary_year import (
    DiaryYearError,
    FetchedPage,
    _tmdb_poster,
    clear_diary_year_state,
    compute_year_stats,
    get_year_wrapped,
    parse_diary_html,
    parse_rss,
    repair_stored_diary,
    scrape_diary_year,
)


def _page(html: str, *, status: int = 200, url: str = "https://letterboxd.com/u/diary/", headers: dict | None = None) -> FetchedPage:
    return FetchedPage(
        status_code=status,
        text=html,
        headers=headers or {"content-type": "text/html"},
        elapsed_ms=10,
        fetcher="test",
        url=url,
    )


def _row(title: str, slug: str, date: str, rated: int | None, *, rewatch: bool, year: int = 1995) -> str:
    off = "" if rewatch else " icon-status-off"
    rating = ""
    if rated is not None:
        rating = f'<td class="col-rating"><span class="rating rated-{rated}">x</span></td>'
    else:
        rating = '<td class="col-rating"></td>'
    return f"""
    <tr class="diary-entry-row">
      <td class="col-production">
        <div data-item-slug="{slug}" data-item-name="{title} ({year})" data-item-link="/film/{slug}/">
          <h2><a href="/film/{slug}/">{title}</a></h2>
        </div>
      </td>
      <td class="col-releaseyear">{year}</td>
      <td class="col-daydate"><a class="daydate" href="/someone/diary/films/for/{date.replace('-', '/')}/">d</a></td>
      {rating}
      <td class="col-rewatch{off}"></td>
    </tr>
    """


def _diary(rows: str, last: int = 1) -> str:
    links = "".join(f'<a href="/page/{n}/">{n}</a>' for n in range(1, last + 1))
    return f'<html><head><title>Diary</title></head><body><table>{rows}</table><div class="paginate-pages">{links}</div></body></html>'


@pytest.fixture(autouse=True)
def _clean(monkeypatch, tmp_path):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path / "store"))
    clear_diary_year_state()
    reset_rate_limits()
    yield
    clear_diary_year_state()


def _row_value(title: str, slug: str, date: str, value: str | None, *, year: int = 1995) -> str:
    if value is None:
        rating = '<td class="col-rating"></td>'
    else:
        rating = f'<td class="col-rating"><input class="rateit-field" value="{value}" /></td>'
    return f"""
    <tr class="diary-entry-row">
      <td class="col-production">
        <div data-item-slug="{slug}" data-item-name="{title} ({year})" data-item-link="/film/{slug}/">
          <h2><a href="/film/{slug}/">{title}</a></h2>
        </div>
      </td>
      <td class="col-daydate"><a class="daydate" href="/someone/diary/films/for/{date.replace('-', '/')}/">d</a></td>
      {rating}
      <td class="col-rewatch icon-status-off"></td>
    </tr>
    """


def test_rating_property_half_stars_and_unrated():
    """parse(scraped 0–10 units) equals the star rating for every half step, and unrated is null."""
    for step in range(1, 11):
        stars = step / 2
        by_class, _ = parse_diary_html(_diary(_row("Heat", "heat", "2026-01-02", step, rewatch=False)))
        by_value, _ = parse_diary_html(_diary(_row_value("Heat", "heat", "2026-01-02", str(step))))
        assert by_class[0]["rating"] == stars
        assert by_value[0]["rating"] == stars
    unrated = [
        _row("Heat", "heat", "2026-01-02", None, rewatch=False),
        _row("Heat", "heat", "2026-01-02", 0, rewatch=False),
        _row_value("Heat", "heat", "2026-01-02", None),
        _row_value("Heat", "heat", "2026-01-02", ""),
        _row_value("Heat", "heat", "2026-01-02", "0"),
        _row_value("Heat", "heat", "2026-01-02", "0.0"),
    ]
    for row in unrated:
        entries, _ = parse_diary_html(_diary(row))
        assert entries[0]["rating"] is None


def test_rss_zero_rating_is_unrated_and_stars_stay_stars():
    xml = _rss(
        RSS_ITEM.format(title="Heat", release=1995, slug="heat", watch="2026-01-02", rewatch="No", rating="4.0")
        + RSS_ITEM.format(title="Blank", release=1999, slug="blank", watch="2026-01-03", rewatch="No", rating="0")
        + RSS_ITEM.format(title="Low", release=1998, slug="low", watch="2026-01-04", rewatch="No", rating="2.5")
    )
    entries, _ = parse_rss(xml, 2026)
    assert [row["rating"] for row in entries] == [4.0, None, 2.5]
    stats = compute_year_stats(entries)
    assert stats["rated_count"] == 2
    assert stats["average_rating"] == 3.25
    assert [row["title"] for row in stats["top_rated"]] == ["Heat", "Low"]


def test_unrated_zero_is_excluded_from_rating_stats():
    entries = [
        {"title": "A Bug's Life", "slug": "a-bugs-life", "rating": 5.0, "rewatch": False, "watch_date": "2026-09-26"},
        {"title": "Blank", "slug": "blank", "rating": 0.0, "rewatch": False, "watch_date": "2026-01-01"},
        {"title": "Gone", "slug": "gone", "rating": None, "rewatch": False, "watch_date": "2026-01-02"},
        {"title": "Heat", "slug": "heat", "rating": 4.0, "rewatch": False, "watch_date": "2026-02-02"},
    ]
    stats = compute_year_stats(entries)
    assert stats["entry_count"] == 4
    assert stats["rated_count"] == 2
    assert stats["average_rating"] == 4.5
    assert [row["title"] for row in stats["top_rated"]] == ["A Bug's Life", "Heat"]


def test_repair_nulls_unrated_and_does_not_guess_ambiguous_stars():
    payload = {
        "source": "diary_html",
        "stats": {
            "entry_count": 3,
            "rated_count": 3,
            "average_rating": 1.67,
            "top_rated": [
                {"title": "Blank", "rating": 0.0, "watch_date": "2026-01-01", "film_url": "https://letterboxd.com/film/blank/", "poster_url": "https://a.ltrbxd.com/resized/film-poster/1/blank-0-230-0-345-crop.jpg"},
                {"title": "Heat", "rating": 4.0, "watch_date": "2026-02-02", "film_url": "https://letterboxd.com/film/heat/", "poster_url": "https://a.ltrbxd.com/resized/film-poster/2/heat-0-230-0-345-crop.jpg", "poster_source": "letterboxd"},
                {"title": "A Bug's Life", "rating": 5.0, "watch_date": "2026-09-26", "film_url": "https://letterboxd.com/film/a-bugs-life/", "poster_url": "https://a.ltrbxd.com/resized/film-poster/3/bug-0-230-0-345-crop.jpg", "poster_source": "letterboxd"},
            ],
        },
        "entries": [
            {"title": "Blank", "slug": "blank", "rating": 0.0, "watch_date": "2026-01-01", "film_url": "https://letterboxd.com/film/blank/"},
            {"title": "Heat", "slug": "heat", "rating": 4.0, "watch_date": "2026-02-02", "film_url": "https://letterboxd.com/film/heat/"},
            {"title": "A Bug's Life", "slug": "a-bugs-life", "rating": 5.0, "watch_date": "2026-09-26", "film_url": "https://letterboxd.com/film/a-bugs-life/"},
        ],
    }
    repaired = repair_stored_diary(payload)
    assert repaired["entries"][0]["rating"] is None
    assert repaired["entries"][2]["rating"] == 5.0
    assert repaired["stats"]["rated_count"] == 2
    assert repaired["stats"]["average_rating"] == 4.5
    assert repaired["needs_rescrape"] is True
    titles = [row["title"] for row in repaired["stats"]["top_rated"]]
    assert titles == ["A Bug's Life", "Heat"]
    bug = repaired["stats"]["top_rated"][0]
    assert bug["poster_url"] == "https://a.ltrbxd.com/resized/film-poster/3/bug-0-230-0-345-crop.jpg"
    assert bug["poster_source"] == "letterboxd"
    again = repair_stored_diary(json.loads(json.dumps(repaired)))
    assert again["stats"]["average_rating"] == 4.5
    assert again["needs_rescrape"] is True


def test_repair_script_rewrites_stored_diaries_without_guessing():
    from app.services.diary_year import store_root
    from scripts.rescrape_year_wrapped import repair_stored_files

    folder = store_root() / "2026"
    folder.mkdir(parents=True)
    payload = {
        "ok": True,
        "username": "ada",
        "year": 2026,
        "source": "diary_html",
        "stats": {"entry_count": 2, "rated_count": 2, "average_rating": 2.5, "top_rated": []},
        "entries": [
            {"title": "Heat", "rating": 5.0, "watch_date": "2026-01-02"},
            {"title": "Blank", "rating": 0.0, "watch_date": "2026-01-03"},
        ],
        "coverage": {"source": "diary_html", "partial": False},
    }
    path = folder / "ada.json"
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    (folder / "index.json").write_text('{"source": "home_export"}', encoding="utf-8")
    tally = repair_stored_files(2026)
    assert tally["repaired"] == 1
    assert tally["needs_rescrape"] == 1
    saved = json.loads(path.read_text(encoding="utf-8"))
    assert saved["entries"][1]["rating"] is None
    assert saved["entries"][0]["rating"] == 5.0
    assert saved["stats"]["rated_count"] == 1
    assert saved["stats"]["average_rating"] == 5.0
    assert saved["needs_rescrape"] is True
    assert json.loads((folder / "index.json").read_text(encoding="utf-8")) == {"source": "home_export"}
    assert repair_stored_files(2026)["unchanged"] == 1


def test_repair_does_not_flag_a_diary_already_on_the_star_scale():
    half = repair_stored_diary({
        "source": "diary_html",
        "stats": {"top_rated": []},
        "entries": [
            {"title": "Camp Rock", "rating": 1.5, "watch_date": "2026-03-09"},
            {"title": "Heat", "rating": 5.0, "watch_date": "2026-01-02"},
        ],
    })
    assert half["needs_rescrape"] is False
    assert half["entries"][1]["rating"] == 5.0
    unambiguous = repair_stored_diary({
        "source": "diary_html",
        "stats": {"top_rated": []},
        "entries": [{"title": "Fargo", "rating": 3.5, "watch_date": "2026-11-29"}],
    })
    assert unambiguous["needs_rescrape"] is False
    assert unambiguous["stats"]["rated_count"] == 1


def test_parse_normalizes_title_date_rating_rewatch_and_url():
    html = _diary(
        _row("Heat", "heat-1995", "2026-01-02", 8, rewatch=False)
        + _row("Heat", "heat-1995", "2026-03-01", 10, rewatch=True)
    )
    entries, last = parse_diary_html(html)
    assert last == 1
    assert entries[0] == {
        "title": "Heat",
        "release_year": 1995,
        "watch_date": "2026-01-02",
        "rating": 4.0,
        "rewatch": False,
        "film_url": "https://letterboxd.com/film/heat-1995/",
        "slug": "heat-1995",
        "reviewed": False,
    }
    assert entries[1]["rewatch"] is True
    assert entries[1]["rating"] == 5.0
    assert entries[1]["reviewed"] is False


def test_review_link_is_a_review_and_an_off_icon_is_not():
    reviewed = _diary(
        """
        <tr class="diary-entry-row">
          <td class="col-production">
            <div data-item-slug="heat-1995" data-item-name="Heat (1995)" data-item-link="/film/heat-1995/">
              <h2><a href="/film/heat-1995/">Heat</a></h2>
            </div>
          </td>
          <td class="col-daydate"><a class="daydate" href="/someone/diary/films/for/2026/01/02/">d</a></td>
          <td class="col-review"><a class="icon-review" href="/someone/film/heat-1995/1/">review</a></td>
        </tr>
        <tr class="diary-entry-row">
          <td class="col-production">
            <div data-item-slug="alien" data-item-name="Alien (1979)" data-item-link="/film/alien/">
              <h2><a href="/film/alien/">Alien</a></h2>
            </div>
          </td>
          <td class="col-daydate"><a class="daydate" href="/someone/diary/films/for/2026/01/03/">d</a></td>
          <td class="col-review icon-status-off"><span class="icon-review icon-status-off"></span></td>
        </tr>
        """
    )
    entries, _last = parse_diary_html(reviewed)
    assert [row["reviewed"] for row in entries] == [True, False]


def test_pagination_follows_every_page_and_drops_other_years():
    seen: list[str] = []

    def fetch(url: str, _timeout: int) -> FetchedPage:
        seen.append(url)
        if url.endswith("/2026/"):
            html = _diary(_row("Heat", "heat-1995", "2026-01-02", 8, rewatch=False), last=2)
        else:
            html = _diary(
                _row("Alien", "alien", "2026-02-02", 6, rewatch=False, year=1979)
                + _row("Old", "old", "2025-12-31", 6, rewatch=False)
            )
        return _page(html, url=url)

    payload = scrape_diary_year("semihmutsuz", 2026, fetch=fetch, sleeper=lambda _s: None)
    assert [item["page"] for item in payload["pages"]] == [1, 2]
    assert [item["count"] for item in payload["pages"]] == [1, 2]
    titles = [row["title"] for row in payload["entries"]]
    assert titles == ["Heat", "Alien"]
    assert payload["stats"]["entry_count"] == 2
    assert payload["stats"]["average_rating"] == 3.5
    assert seen[0].endswith("/semihmutsuz/diary/films/for/2026/")
    assert "/page/2/" in seen[1]


def test_blocked_response_includes_cloudflare_evidence():
    def fetch(url: str, _timeout: int) -> FetchedPage:
        return _page(
            "<html><head><title>Just a moment...</title></head><body>cf-browser-verification</body></html>",
            status=403,
            url=url,
            headers={"cf-ray": "abc123-CMH", "cf-mitigated": "challenge", "content-type": "text/html"},
        )

    with pytest.raises(DiaryYearError) as caught:
        scrape_diary_year("semihmutsuz", 2026, fetch=fetch, sleeper=lambda _s: None)
    assert caught.value.code == "scrape_blocked"
    blocked = caught.value.evidence["blocked"]
    assert blocked[0]["http_status"] == 403
    assert blocked[0]["cf_ray"] == "abc123-CMH"
    assert blocked[0]["cf_mitigated"] == "challenge"
    assert "Just a moment" in blocked[0]["page_title"]


def test_unknown_user_and_private_diary_and_empty():
    def missing(url: str, _timeout: int) -> FetchedPage:
        return _page("<html><head><title>Page not found</title></head></html>", status=404, url=url)

    with pytest.raises(DiaryYearError) as missing_err:
        scrape_diary_year("nope", 2026, fetch=missing, sleeper=lambda _s: None)
    assert missing_err.value.code == "user_not_found"

    def private(url: str, _timeout: int) -> FetchedPage:
        return _page("<html><title>Letterboxd</title><body>This profile is private</body></html>", url=url)

    with pytest.raises(DiaryYearError) as private_err:
        scrape_diary_year("hidden", 2026, fetch=private, sleeper=lambda _s: None)
    assert private_err.value.code == "private_diary"

    def empty(url: str, _timeout: int) -> FetchedPage:
        if "films/diary" in url:
            return _page("<html><title>Page not found</title></head>", status=404, url=url)
        return _page(_diary(""), url=url)

    payload = scrape_diary_year("quiet", 2026, fetch=empty, sleeper=lambda _s: None)
    assert payload["stats"]["entry_count"] == 0
    assert payload["entries"] == []


def test_cache_and_inflight_dedupe_share_one_fetch():
    calls = {"n": 0}
    gate = threading.Event()

    def fetch(url: str, _timeout: int) -> FetchedPage:
        calls["n"] += 1
        if calls["n"] == 1:
            gate.wait(2)
        return _page(_diary(_row("Heat", "heat-1995", "2026-01-02", 8, rewatch=False)), url=url)

    results: list[dict] = []
    errors: list[BaseException] = []

    def run():
        try:
            results.append(get_year_wrapped("semihmutsuz", 2026, fetch=fetch, sleeper=lambda _s: None))
        except BaseException as exc:  # noqa: BLE001 - test collects worker failures
            errors.append(exc)

    first = threading.Thread(target=run)
    first.start()
    second = threading.Thread(target=run)
    second.start()
    time.sleep(0.05)
    gate.set()
    first.join(3)
    second.join(3)
    assert errors == []
    assert calls["n"] == 1
    assert len(results) == 2
    assert any(row.get("deduped") for row in results)
    again = get_year_wrapped("semihmutsuz", 2026, fetch=fetch, sleeper=lambda _s: None)
    assert again["cached"] is True
    assert calls["n"] == 1


RSS_ITEM = """
<item>
  <title>{title}, {release} - ★★★★</title>
  <link>https://letterboxd.com/someone/film/{slug}/</link>
  <letterboxd:watchedDate xmlns:letterboxd="https://letterboxd.com">{watch}</letterboxd:watchedDate>
  <letterboxd:rewatch xmlns:letterboxd="https://letterboxd.com">{rewatch}</letterboxd:rewatch>
  <letterboxd:filmTitle xmlns:letterboxd="https://letterboxd.com">{title}</letterboxd:filmTitle>
  <letterboxd:filmYear xmlns:letterboxd="https://letterboxd.com">{release}</letterboxd:filmYear>
  <letterboxd:memberRating xmlns:letterboxd="https://letterboxd.com">{rating}</letterboxd:memberRating>
  <description>&lt;img src="https://a.ltrbxd.com/resized/{slug}.jpg"/&gt;</description>
</item>
"""


def _rss(items: str) -> str:
    return (
        "<?xml version='1.0' encoding='utf-8'?>"
        '<rss version="2.0" xmlns:letterboxd="https://letterboxd.com">'
        f"<channel><title>Diary</title>{items}</channel></rss>"
    )


def test_stored_diary_view_does_not_call_tmdb(tmp_path, monkeypatch):
    monkeypatch.setenv("TMDB_API_KEY", "test-key")
    store = tmp_path / "store" / "2026"
    store.mkdir(parents=True)
    (store / "ada.json").write_text(json.dumps({
        "ok": True,
        "username": "ada",
        "year": 2026,
        "source": "diary_html",
        "stats": {"entry_count": 1, "top_rated": [{"title": "Heat", "poster_url": None, "rating": 5}]},
        "entries": [{"title": "Heat"}],
        "coverage": {"source": "diary_html", "partial": False},
    }), encoding="utf-8")

    def fetch(*_args, **_kwargs):
        raise AssertionError("letterboxd")

    served = get_year_wrapped("ada", 2026, fetch=fetch)
    assert served["stored"] is True
    assert served["stats"]["top_rated"][0]["poster_url"] is None


def test_public_rss_view_does_not_call_tmdb(monkeypatch):
    monkeypatch.setenv("TMDB_API_KEY", "test-key")
    rss = (
        "<?xml version='1.0' encoding='utf-8'?>"
        '<rss version="2.0" xmlns:letterboxd="https://letterboxd.com"><channel><item>'
        "<link>https://letterboxd.com/film/heat/</link>"
        '<letterboxd:watchedDate xmlns:letterboxd="https://letterboxd.com">2026-01-02</letterboxd:watchedDate>'
        '<letterboxd:filmTitle xmlns:letterboxd="https://letterboxd.com">Heat</letterboxd:filmTitle>'
        '<letterboxd:memberRating xmlns:letterboxd="https://letterboxd.com">4.0</letterboxd:memberRating>'
        "</item></channel></rss>"
    )

    def fetch(url: str, _timeout: int) -> FetchedPage:
        return _page(rss, url=url, headers={"content-type": "application/rss+xml"})

    payload = get_year_wrapped("newuser", 2026, fetch=fetch, sleeper=lambda _s: None)
    assert payload["source"] == "rss"
    assert payload["stats"]["top_rated"][0]["title"] == "Heat"
    assert payload["stats"]["top_rated"][0]["poster_url"] is None


def test_public_year_reads_rss_and_does_not_request_diary_html():
    seen: list[str] = []

    def fetch(url: str, _timeout: int) -> FetchedPage:
        seen.append(url)
        return _page("<html><title>Just a moment...</title></html>", status=403, url=url)

    payload = get_year_wrapped("unknownuser", 2026, fetch=fetch, sleeper=lambda _s: None)
    assert seen == ["https://letterboxd.com/unknownuser/rss/"]
    assert payload["ok"] is True
    assert payload["source"] == "unavailable"
    assert "ZIP" in payload["message"]


def test_rss_fallback_uses_watch_date_rating_and_rewatch_when_html_is_blocked():
    rss = _rss(
        RSS_ITEM.format(title="Heat", release=1995, slug="heat", watch="2026-01-02", rewatch="No", rating="4.0")
        + RSS_ITEM.format(title="Alien", release=1979, slug="alien", watch="2026-03-04", rewatch="Yes", rating="5.0")
        + RSS_ITEM.format(title="Old", release=1990, slug="old", watch="2025-12-01", rewatch="No", rating="2.0")
    )

    def fetch(url: str, _timeout: int) -> FetchedPage:
        if url.endswith("/rss/"):
            return _page(rss, url=url, headers={"content-type": "application/rss+xml"})
        return _page(
            "<html><head><title>Just a moment...</title></head><body>cdn-cgi/challenge</body></html>",
            status=403,
            url=url,
            headers={"cf-ray": "ray-rss", "cf-mitigated": "challenge"},
        )

    payload = scrape_diary_year("semihmutsuz", 2026, fetch=fetch, sleeper=lambda _s: None)
    assert payload["source"] == "rss"
    assert payload["coverage"]["partial"] is False
    assert payload["coverage"]["diary_html_blocked"] is True
    titles = [row["title"] for row in payload["entries"]]
    assert titles == ["Heat", "Alien"]
    assert payload["entries"][1]["rewatch"] is True
    assert payload["entries"][0]["rating"] == 4.0
    assert payload["entries"][0]["film_url"] == "https://letterboxd.com/film/heat/"
    assert payload["entries"][0]["watch_date"] == "2026-01-02"
    assert payload["stats"]["entry_count"] == 2
    assert payload["stats"]["rewatch_count"] == 1


def test_a_full_profile_feed_is_marked_partial():
    rows = "".join(
        RSS_ITEM.format(
            title=f"Film {n}",
            release=2000,
            slug=f"film-{n}",
            watch=f"2026-06-{(n % 28) + 1:02d}",
            rewatch="No",
            rating="3.0",
        )
        for n in range(50)
    )

    def fetch(url: str, _timeout: int) -> FetchedPage:
        if url.endswith("/rss/"):
            return _page(_rss(rows), url=url)
        return _page("<html><title>Just a moment...</title>cdn-cgi/challenge</html>", status=403, url=url)

    payload = scrape_diary_year("semihmutsuz", 2026, fetch=fetch, sleeper=lambda _s: None)
    assert payload["coverage"]["partial"] is True
    assert payload["coverage"]["diary_entries"] == 50
    assert payload["stats"]["entry_count"] == 50


def test_stats_are_deterministic():
    entries = [
        {"title": "B", "slug": "b", "rating": 4, "rewatch": False, "watch_date": "2026-02-01", "film_url": "https://letterboxd.com/film/b/"},
        {"title": "A", "slug": "a", "rating": 5, "rewatch": True, "watch_date": "2026-02-02", "film_url": "https://letterboxd.com/film/a/"},
        {"title": "A", "slug": "a", "rating": 3, "rewatch": False, "watch_date": "2026-01-02", "film_url": "https://letterboxd.com/film/a/"},
    ]
    stats = compute_year_stats(entries)
    assert stats["entry_count"] == 3
    assert stats["unique_films"] == 2
    assert stats["rewatch_count"] == 1
    assert stats["average_rating"] == 4.0
    assert stats["busiest_month"] == "2026-02"
    assert stats["top_rated"][0]["title"] == "A"
    assert stats["first_watch"] == "2026-01-02"


@pytest.fixture
async def client():
    with patch.dict("os.environ", {"TMDB_API_KEY": "test-key"}):
        from app.main import create_app

        app = create_app()
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac


@pytest.mark.asyncio
async def test_year_wrapped_route_returns_entries(client):
    payload = {
        "ok": True,
        "state": "ready",
        "cached": False,
        "username": "semihmutsuz",
        "year": 2026,
        "fetch_ms": 12,
        "pages": [{"page": 1, "count": 1}],
        "page_count": 1,
        "stats": {"entry_count": 1, "average_rating": 4.0, "top_rated": []},
        "entries": [{"title": "Heat", "watch_date": "2026-01-02", "rating": 4, "rewatch": False, "film_url": "https://letterboxd.com/film/heat/", "poster_url": "https://a.ltrbxd.com/heat.jpg"}],
        "attempts": [],
    }
    with patch("app.routes.diary_year.read_published_year", new_callable=AsyncMock, return_value=payload):
        response = await client.get("/api/year-wrapped", params={"username": "SemihMutsuz"})
    assert response.status_code == 200
    assert response.json()["username"] == "semihmutsuz"
    assert response.json()["stats"]["entry_count"] == 1
    assert response.json()["entries"][0]["poster_url"].endswith("/heat.jpg")


@pytest.mark.asyncio
async def test_year_wrapped_route_unknown_user_is_being_prepared(client, monkeypatch, tmp_path):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path))
    response = await client.get("/api/year-wrapped", params={"username": "zzznone"})
    assert response.status_code == 200
    body = response.json()
    assert body["state"] == "being_prepared"
    assert body["entries"] == []
    assert body["username"] == "zzznone"


@pytest.mark.asyncio
async def test_year_wrapped_rejects_bad_username(client):
    response = await client.get("/api/year-wrapped", params={"username": "not a user"})
    assert response.status_code == 400
    assert response.json()["detail"]["error_code"] == "invalid_username"


@pytest.mark.asyncio
async def test_year_wrapped_route_caches_ready_wraps_only(client):
    ready = {"ok": True, "state": "ready", "username": "ada", "year": 2026, "stats": {}, "entries": []}
    reader = AsyncMock(return_value=ready)
    with patch("app.routes.diary_year.read_published_year", reader):
        first = await client.get("/api/year-wrapped", params={"username": "ada"})
        second = await client.get("/api/year-wrapped", params={"username": "ada"})
    assert first.json() == second.json()
    assert reader.await_count == 1

    pending = {"ok": True, "state": "being_prepared", "username": "bob", "year": 2026, "stats": {}, "entries": []}
    reader = AsyncMock(return_value=pending)
    with patch("app.routes.diary_year.read_published_year", reader):
        await client.get("/api/year-wrapped", params={"username": "bob"})
        await client.get("/api/year-wrapped", params={"username": "bob"})
    assert reader.await_count == 2


class _TmdbResponse:
    def __init__(self, payload: dict):
        self._payload = payload

    def read(self):
        return json.dumps(self._payload).encode("utf-8")

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False


def test_tmdb_poster_requires_an_exact_release_year(monkeypatch):
    monkeypatch.setenv("TMDB_API_KEY", "test-key")
    clear_diary_year_state()
    searches = {
        "Fingered": [{"title": "Deadful Melody", "release_date": "1994-01-01", "poster_path": "/deadful.jpg"}],
        "The Tree": [{"title": "The Tree", "release_date": "2018-05-01", "poster_path": "/tree.jpg"}],
        "Blank": [
            {"title": "Blank", "release_date": "2022-01-01", "poster_path": "/blank-2022.jpg"},
            {"title": "Blank", "release_date": "2023-06-01", "poster_path": "/blank-2023.jpg"},
        ],
        "Heat": [{"title": "Heat", "release_date": "1995-12-15", "poster_path": "/heat.jpg"}],
    }

    def fake_urlopen(request, timeout=8):
        from urllib.parse import parse_qs, urlparse

        query = parse_qs(urlparse(request.full_url).query).get("query", [""])[0]
        return _TmdbResponse({"results": searches.get(query, [])})

    monkeypatch.setattr("app.services.diary_year.urlopen", fake_urlopen)

    assert _tmdb_poster("Fingered", 1972) is None
    assert _tmdb_poster("The Tree", 2015) is None
    assert _tmdb_poster("Blank", 2023) == "https://image.tmdb.org/t/p/w342/blank-2023.jpg"
    assert _tmdb_poster("Heat", 1995) == "https://image.tmdb.org/t/p/w342/heat.jpg"
    assert _tmdb_poster("Heat", None) is None
