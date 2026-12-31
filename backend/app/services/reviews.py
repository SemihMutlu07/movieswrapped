"""Parse a Letterboxd member's public reviews listing into year-wrapped records.

The fetcher is injectable, the same as ``diary_year``. A blocked, empty, or
missing listing returns ``[]`` with a status; it never fails a diary scrape.
Only the first ``MAX_REVIEW_PAGES`` pages and ``MAX_REVIEWS`` reviews are read.
"""

from __future__ import annotations

import re
import time
from typing import Any, Callable, Optional

from bs4 import BeautifulSoup

from app.services.diary_year import (
    BASE_URL,
    PAGE_TIMEOUT_SECONDS,
    DiaryYearError,
    FetchedPage,
    _classify,
    _default_fetch,
    _rating,
)

Fetch = Callable[[str, int], FetchedPage]

MAX_REVIEW_PAGES = 2
MAX_REVIEWS = 50
REVIEW_PAGE_DELAY_SECONDS = 0.25
REVIEW_DEADLINE_SECONDS = 15.0
REVIEW_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Referer": "https://letterboxd.com/",
}

_FILM_HREF_RE = re.compile(r"/film/([^/?#]+)/?")
_DATE_IN_HREF_RE = re.compile(r"/(\d{4})/(\d{2})/(\d{2})/")
_DATE_ISO_RE = re.compile(r"^(\d{4}-\d{2}-\d{2})")
_LIKES_RE = re.compile(r"([\d][\d.,]*)\s*([kKmM])?")
_SPOILER_LINE = "This review may contain spoilers. I can handle the truth."

_DATE_FORMATS = (
    "%Y-%m-%d",
    "%b %d, %Y",
    "%B %d, %Y",
    "%d %b %Y",
    "%d %B %Y",
)


def _clean_text(value: Any) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def _parse_date(value: Any) -> Optional[str]:
    text = _clean_text(value)
    if not text:
        return None
    match = _DATE_ISO_RE.match(text)
    if match:
        return match.group(1)
    for fmt in _DATE_FORMATS:
        try:
            return time.strptime(text, fmt) and time.strftime("%Y-%m-%d", time.strptime(text, fmt))
        except ValueError:
            continue
    return None


def _date_from(node) -> Optional[str]:
    if node is None:
        return None
    for time_node in node.select("time[datetime], time"):
        parsed = _parse_date(time_node.get("datetime") or time_node.get_text(" ", strip=True))
        if parsed:
            return parsed
    for selector in ("[data-date]", ".date", ".review-date", ".js-review-date"):
        date_node = node.select_one(selector)
        if date_node is not None:
            parsed = _parse_date(date_node.get("data-date") or date_node.get_text(" ", strip=True))
            if parsed:
                return parsed
    for link in node.select("a[href]"):
        match = _DATE_IN_HREF_RE.search(str(link.get("href") or ""))
        if match:
            return f"{match.group(1)}-{match.group(2)}-{match.group(3)}"
    return None


def _parse_likes(value: Any) -> int:
    text = _clean_text(value)
    match = _LIKES_RE.search(text)
    if not match:
        return 0
    number = match.group(1).replace(",", "")
    try:
        amount = float(number)
    except ValueError:
        return 0
    suffix = (match.group(2) or "").lower()
    if suffix == "k":
        amount *= 1000
    elif suffix == "m":
        amount *= 1_000_000
    return max(0, int(amount))


def _likes_from(node) -> int:
    for selector in (".like-link-target[data-count]", ".like-count", ".likes", "a[href*='/likes/']", "[data-like-count]"):
        like_node = node.select_one(selector)
        if like_node is None:
            continue
        raw = like_node.get("data-count") or like_node.get("data-like-count") or like_node.get_text(" ", strip=True)
        count = _parse_likes(raw)
        if count or _LIKES_RE.search(_clean_text(raw)):
            return count
    return 0


def _review_rating(node) -> Optional[float]:
    """Stars from a review block: legacy rated-N widgets or inline SVG stars."""
    rating_node = node.select_one(".rating, .rating[class*='rated-'], input.rateit-field")
    rating = _rating(rating_node)
    if rating is not None:
        return rating
    glyph = node.select_one(".inline-rating svg[aria-label], svg.-rating[aria-label], .inline-rating")
    if glyph is not None:
        label = str(glyph.get("aria-label") or glyph.get_text(" ", strip=True))
        full = label.count("★")
        half = 0.5 if "½" in label else 0.0
        stars = full + half
        if 0 < stars <= 5:
            return stars
    return None


def _review_text(node) -> str:
    body = node.select_one(".body-text, .review-body, .js-review-body")
    if body is None:
        return ""
    for br in body.find_all("br"):
        br.replace_with("\n")
    text = body.get_text("\n", strip=True)
    lines = []
    for line in text.splitlines():
        cleaned = _clean_text(line)
        if not cleaned or cleaned == _SPOILER_LINE:
            continue
        lines.append(cleaned)
    return "\n".join(lines).strip()


def _review_containers(soup: BeautifulSoup) -> list[Any]:
    # Current Letterboxd pages put the film title and date in article.production-viewing
    # and the review body in a child div.js-review; older fixtures use film-detail rows.
    containers = soup.select("article.production-viewing")
    if containers:
        return containers
    containers = soup.select("li.film-detail, div.film-detail")
    if containers:
        return containers
    return soup.select("li.review, div.review, article.review, .js-review")


def parse_reviews_html(html: str) -> tuple[list[dict[str, Any]], int]:
    """Return review records on one page and the last page number."""
    soup = BeautifulSoup(html or "", "html.parser")
    last_page = 1
    for anchor in soup.select(".paginate-pages a, .paginate-page a"):
        href = str(anchor.get("href") or "")
        href_match = re.search(r"/page/(\d+)/?", href)
        raw = href_match.group(1) if href_match else anchor.get_text(strip=True)
        try:
            value = int(raw)
        except ValueError:
            continue
        if value > last_page:
            last_page = value

    reviews: list[dict[str, Any]] = []
    for node in _review_containers(soup):
        title_link = node.select_one("h2.primaryname, .primaryname, h2 a, h3 a, h4 a, .headline-2 a, .headline-3 a, a.name")
        slug = str(node.get("data-film-slug") or node.get("data-item-slug") or "").strip()
        if not slug:
            for link in node.select("a[href]"):
                match = _FILM_HREF_RE.search(str(link.get("href") or ""))
                if match:
                    slug = match.group(1).strip()
                    break
        title = title_link.get_text(" ", strip=True) if title_link is not None else ""
        if not title:
            for link in node.select("a[href*='/film/']"):
                candidate = _clean_text(link.get_text(" ", strip=True))
                if candidate:
                    title = candidate
                    break
        if not title:
            title = _clean_text(node.get("data-film-name") or node.get("data-film-title") or "")
            title = re.sub(r"\s*\(\d{4}\)\s*$", "", title)
        if not title:
            continue

        rating = _review_rating(node)
        text = _review_text(node)
        if not text:
            continue
        reviews.append({
            "title": title,
            "slug": slug,
            "date": _date_from(node),
            "rating": rating,
            "text": text,
            "likes": _likes_from(node),
        })
    return reviews, last_page


def fetch_reviews(
    username: str,
    *,
    fetch: Optional[Fetch] = None,
    sleeper: Callable[[float], None] = time.sleep,
    page_delay: float = REVIEW_PAGE_DELAY_SECONDS,
    max_pages: int = MAX_REVIEW_PAGES,
    max_reviews: int = MAX_REVIEWS,
    deadline_seconds: float = REVIEW_DEADLINE_SECONDS,
) -> dict[str, Any]:
    """Read the first bounded pages of ``/<username>/reviews/``. Never raises for HTTP blocks."""
    fetch = fetch or _default_fetch
    clean = str(username or "").strip().lstrip("@").lower()
    started = time.perf_counter()
    deadline = started + deadline_seconds
    base = f"{BASE_URL}/{clean}/reviews/"
    reviews: list[dict[str, Any]] = []
    pages: list[dict[str, Any]] = []
    status = "empty"
    failure: Optional[str] = None
    last_page = 1
    if not clean or max_pages < 1 or max_reviews < 1:
        return {"reviews": [], "status": "empty", "pages": [], "page_count": 0, "last_page": 1}

    for number in range(1, max_pages + 1):
        if number > 1:
            if number > last_page:
                break
            if time.perf_counter() > deadline:
                failure = "timeout"
                status = failure
                break
            sleeper(page_delay)
        url = base if number == 1 else f"{base.rstrip('/')}/page/{number}/"
        try:
            page = fetch(url, PAGE_TIMEOUT_SECONDS)
        except DiaryYearError as exc:
            failure = "blocked" if exc.code in ("scrape_blocked", "rate_limited", "network_error") else "error"
            status = failure
            break
        except Exception:
            failure = "error"
            status = failure
            break
        kind = _classify(page)
        if kind != "ok":
            failure = kind
            status = failure
            break
        page_rows, reported = parse_reviews_html(page.text)
        if number == 1:
            last_page = reported
        if page_rows:
            pages.append({"page": number, "count": len(page_rows), "url": url})
            reviews.extend(page_rows)
            if len(reviews) >= max_reviews:
                reviews = reviews[:max_reviews]
                break
        elif number == 1:
            status = "empty"

    if failure is None and reviews:
        status = "ok"
    return {
        "reviews": reviews,
        "status": status,
        "pages": pages,
        "page_count": len(pages),
        "last_page": last_page,
    }


def _reviews_for_payload(payload: dict[str, Any], reviews: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Keep reviews written in the wrapped year, or about a film in its diary."""
    year = payload.get("year")
    if not isinstance(year, int):
        return reviews
    entries = payload.get("entries") if isinstance(payload.get("entries"), list) else []
    slugs = {str(row.get("slug") or "").strip().lower() for row in entries if isinstance(row, dict) and row.get("slug")}
    titles = {str(row.get("title") or "").strip().lower() for row in entries if isinstance(row, dict) and row.get("title")}
    kept: list[dict[str, Any]] = []
    for review in reviews:
        date = str(review.get("date") or "")
        slug = str(review.get("slug") or "").strip().lower()
        title = str(review.get("title") or "").strip().lower()
        in_year = date[:4].isdigit() and int(date[:4]) == year
        in_diary = bool((slug and slug in slugs) or (title and title in titles))
        if in_year or in_diary:
            kept.append(review)
    return kept


def _record_status(payload: dict[str, Any], status: str, count: int) -> None:
    coverage = payload.get("coverage")
    if not isinstance(coverage, dict):
        coverage = {}
        payload["coverage"] = coverage
    coverage["reviews_status"] = status
    coverage["reviews_count"] = count


def attach_reviews(
    payload: dict[str, Any],
    *,
    fetch: Optional[Fetch] = None,
    sleeper: Callable[[float], None] = time.sleep,
    **kwargs: Any,
) -> dict[str, Any]:
    """Add ``reviews`` to a year payload only when the public listing has written reviews.

    A failed or blocked reviews request leaves the diary payload untouched and
    records ``coverage.reviews_status``. It never raises.
    """
    if not isinstance(payload, dict):
        return payload
    username = str(payload.get("username") or "").strip().lstrip("@")
    entries = payload.get("entries") if isinstance(payload.get("entries"), list) else []
    if not username or not entries:
        return payload
    if not any(isinstance(row, dict) and bool(row.get("reviewed")) for row in entries):
        _record_status(payload, "skipped_no_reviews", 0)
        return payload
    result = fetch_reviews(username, fetch=fetch, sleeper=sleeper, **kwargs)
    status = str(result.get("status") or "error")
    raw_reviews = result.get("reviews") if isinstance(result.get("reviews"), list) else []
    reviews = _reviews_for_payload(payload, raw_reviews)
    if status == "ok" and not reviews:
        status = "empty"
    _record_status(payload, status, len(reviews))
    if reviews:
        payload["reviews"] = reviews
    elif status in ("empty", "ok"):
        payload.pop("reviews", None)
    return payload
