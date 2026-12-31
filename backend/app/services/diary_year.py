"""Scrape one public Letterboxd diary year and compute stats from those rows.

The fetcher is injectable so tests never hit Letterboxd. The default fetcher
uses one curl_cffi Safari session, the same impersonation as the residential
worker. A Cloudflare challenge is returned as evidence, not as an empty diary.
"""

from __future__ import annotations

import json
import logging
import os
import re
import threading
import time
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Callable, Optional
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)

BASE_URL = "https://letterboxd.com"
LB_NS = "{https://letterboxd.com}"
# Letterboxd's profile RSS is the latest activity only, and ?page=2 repeats it. It held 50
# films until 16 Dec 2026 and 10 since. Lists are extra items and do not count toward this.
RSS_FEED_CAP = 10
RSS_FEED_CAP_OLD = 50
WRAPPED_YEAR = 2026
PAGE_TIMEOUT_SECONDS = 12
PROFILE_TIMEOUT_SECONDS = 6
DEADLINE_SECONDS = 50
PAGE_DELAY_SECONDS = 0.25
MAX_PAGES = 40
CACHE_TTL_SECONDS = 60 * 60
HIGHLIGHT_LIMIT = 8
TEASER_TTL_SECONDS = 10 * 60
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Referer": "https://letterboxd.com/",
}

Fetch = Callable[[str, int], "FetchedPage"]

_lock = threading.Lock()
_cache: dict[str, tuple[float, dict[str, Any]]] = {}
_inflight: dict[str, threading.Event] = {}
_inflight_box: dict[str, Any] = {}
_film_cache: dict[tuple[str, Optional[int]], dict[str, Any]] = {}
_teaser_cache: dict[str, tuple[float, dict[str, Any]]] = {}
_session_lock = threading.Lock()
_safari: Any = None
_fetcher_name = "urllib"


class DiaryYearError(Exception):
    def __init__(self, code: str, message: str, evidence: Optional[dict[str, Any]] = None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.evidence = evidence or {}


@dataclass
class FetchedPage:
    status_code: int
    text: str
    headers: dict[str, str]
    elapsed_ms: int
    fetcher: str
    url: str


def clear_diary_year_state() -> None:
    """Drop caches so tests do not share a warm result."""
    with _lock:
        _cache.clear()
        _inflight.clear()
        _inflight_box.clear()
        _film_cache.clear()
        _teaser_cache.clear()


def store_root() -> Path:
    """Prepared diaries live at data/year_wrapped/<year>/<user>.json, not data/u/."""
    configured = os.getenv("YEAR_WRAPPED_DIR", "").strip()
    if configured:
        return Path(configured)
    return Path(__file__).resolve().parents[2] / "data" / "year_wrapped"


def stored_year_path(username: str, year: int) -> Path:
    return store_root() / str(year) / f"{username.lower()}.json"


def load_stored_year(username: str, year: int) -> Optional[dict[str, Any]]:
    """Return a previously scraped full diary, ignoring partial RSS files."""
    path = stored_year_path(username, year)
    if not path.is_file():
        return None
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    if not isinstance(payload, dict) or payload.get("ok") is not True:
        return None
    if payload.get("source") != "diary_html":
        return None
    coverage = payload.get("coverage") or {}
    if coverage.get("partial"):
        return None
    served = dict(payload)
    served["stored"] = True
    served["cached"] = True
    served["fetch_ms"] = 0
    return served


def write_stored_year(payload: dict[str, Any]) -> Path:
    """Atomically replace one user's stored diary. A second run overwrites the same file."""
    username = str(payload.get("username") or "").strip().lower()
    year = int(payload.get("year"))
    if not username or payload.get("source") != "diary_html":
        raise DiaryYearError("scrape_failed", "Only a full diary result can be stored.")
    if (payload.get("coverage") or {}).get("partial"):
        raise DiaryYearError("scrape_failed", "A partial diary is not stored as a full year.")
    path = stored_year_path(username, year)
    path.parent.mkdir(parents=True, exist_ok=True)
    body = dict(payload)
    body["username"] = username
    body["stored"] = True
    body["generated_at"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    temporary = path.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(body, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(path)
    return path


def _is_cloudflare(body: str) -> bool:
    head = (body or "")[:4000].lower()
    return (
        "just a moment" in head
        or "challenges.cloudflare.com" in head
        or "cf-browser-verification" in head
        or "cdn-cgi/challenge" in head
        or "attention required! | cloudflare" in head
    )


def _is_private(body: str) -> bool:
    head = (body or "")[:8000].lower()
    return (
        "this profile is private" in head
        or "profile is private" in head
        or "this diary is private" in head
        or "only people they follow" in head
    )


def _looks_like_diary(body: str) -> bool:
    lowered = (body or "").lower()
    return (
        "diary-entry-row" in lowered
        or "col-daydate" in lowered
        or "paginate-pages" in lowered
        or "diary-table" in lowered
    )


def _header(headers: dict[str, str], name: str) -> Optional[str]:
    for key, value in headers.items():
        if key.lower() == name.lower():
            return value
    return None


def _title_of(html: str) -> str:
    match = re.search(r"<title>(.*?)</title>", html or "", re.IGNORECASE | re.DOTALL)
    if not match:
        return ""
    return re.sub(r"\s+", " ", match.group(1)).strip()[:180]


def evidence_for(page: FetchedPage) -> dict[str, Any]:
    return {
        "url": page.url,
        "http_status": page.status_code,
        "cf_ray": _header(page.headers, "cf-ray"),
        "cf_mitigated": _header(page.headers, "cf-mitigated"),
        "content_type": _header(page.headers, "content-type"),
        "page_title": _title_of(page.text),
        "fetcher": page.fetcher,
        "elapsed_ms": page.elapsed_ms,
        "body_excerpt": re.sub(r"\s+", " ", (page.text or "")[:180]).strip(),
    }


# Half-star counts the buggy value parser can store as either a real star
# or a doubled rating at or below 2.5. 3.5 and 4.5 only come from 7 and 9.
_AMBIGUOUS_STARS = {1.0, 2.0, 3.0, 4.0, 5.0}
# The value parser cannot emit these from an integer 0–10 field.
_STAR_SCALE_PROOF = {0.5, 1.5, 2.5}


def _rating_units(node) -> Optional[float]:
    """0–10 half-star count from a diary cell. 10 is five stars."""
    classes = node.get("class") or []
    for cls in classes:
        match = re.match(r"rated-(\d+)$", str(cls))
        if match:
            return float(match.group(1))
    value = node.get("value")
    if value in (None, ""):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _rating(node) -> Optional[float]:
    """Stars from a diary cell, or None when the film is unrated.

    ``rated-N`` and ``input.rateit-field`` are both a 0–10 half-star count.
    Halving only values above 5 stored a real 2.5 as 5. Zero is an empty
    widget, not a rating.
    """
    if node is None:
        return None
    units = _rating_units(node)
    if units is None or units <= 0:
        return None
    stars = units / 2
    if stars > 5:
        return None
    return stars


def _counted_rating(value: Any) -> Optional[float]:
    """A real star rating. Missing and 0 are unrated and stay out of averages."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    number = float(value)
    if number != number or number <= 0:
        return None
    return number


def _reviewed(row) -> bool:
    """True when the diary row links to a review. An empty review icon is not one."""
    cell = row.select_one("td.col-review")
    if cell is None:
        return False
    blob = " ".join(str(part) for part in (cell.get("class") or []))
    if "icon-status-off" in blob:
        return False
    icon = cell.select_one("a[href]")
    if icon is None:
        return False
    icon_blob = " ".join(str(part) for part in (icon.get("class") or []))
    return "icon-status-off" not in icon_blob


def _film_url(slug: str, href: str) -> str:
    path = href or ""
    if path.startswith("http"):
        path = re.sub(r"^https?://(?:www\.)?letterboxd\.com", "", path)
    if "/film/" in path:
        slug_match = re.search(r"/film/([^/?#]+)/?", path)
        if slug_match:
            return f"{BASE_URL}/film/{slug_match.group(1)}/"
    if slug:
        return f"{BASE_URL}/film/{slug}/"
    return ""


def parse_diary_html(html: str) -> tuple[list[dict[str, Any]], int]:
    """Return diary entries on this page and the last page number."""
    soup = BeautifulSoup(html or "", "html.parser")
    last_page = 1
    for anchor in soup.select(".paginate-pages a, .paginate-page a"):
        try:
            value = int(anchor.get_text(strip=True))
        except ValueError:
            continue
        if value > last_page:
            last_page = value

    entries: list[dict[str, Any]] = []
    rows = soup.select("tr.diary-entry-row")
    if not rows:
        rows = [row for row in soup.select("tr") if row.select_one(".col-daydate, .col-production")]
    for row in rows:
        poster = row.select_one("[data-item-slug], [data-film-slug], [data-film-id]")
        title_link = row.select_one(".col-production h2 a, .col-production h3 a, .col-production a, h2 a, h3 a")
        item_name = ""
        slug = ""
        raw_href = ""
        if poster is not None:
            item_name = str(poster.get("data-item-name") or poster.get("data-film-name") or "")
            slug = str(poster.get("data-item-slug") or poster.get("data-film-slug") or "")
            raw_href = str(poster.get("data-item-link") or poster.get("data-target-link") or "")
        if title_link is not None and title_link.get("href"):
            raw_href = raw_href or str(title_link.get("href"))
        title = title_link.get_text(strip=True) if title_link else ""
        release_year: Optional[int] = None
        year_text = ""
        year_cell = row.select_one(".col-releaseyear")
        if year_cell:
            year_text = year_cell.get_text(strip=True)
        name_match = re.match(r"^(.*) \((\d{4})\)$", item_name)
        if not title and name_match:
            title = name_match.group(1).strip()
        if name_match and not year_text:
            year_text = name_match.group(2)
        if year_text.isdigit():
            release_year = int(year_text)
        if not title:
            continue

        watch_date = None
        day_link = row.select_one("a.daydate, .col-daydate a")
        if day_link and day_link.get("href"):
            date_match = re.search(r"/(\d{4})/(\d{2})/(\d{2})/", str(day_link.get("href")))
            if date_match:
                watch_date = f"{date_match.group(1)}-{date_match.group(2)}-{date_match.group(3)}"

        rating_node = row.select_one(".col-rating .rating, .rating[class*='rated-'], input.rateit-field")
        rewatch = row.select_one(".col-rewatch.icon-status-off") is None and row.select_one(".col-rewatch") is not None
        if row.select_one(".col-rewatch") is None:
            rewatch = bool(row.select_one(".icon-rewatch, .rewatch"))

        entries.append({
            "title": title,
            "release_year": release_year,
            "watch_date": watch_date,
            "rating": _rating(rating_node),
            "rewatch": rewatch,
            "reviewed": _reviewed(row),
            "film_url": _film_url(slug, raw_href),
            "slug": slug,
        })
    return entries, last_page


def _base_urls(username: str, year: int) -> list[str]:
    return [
        f"{BASE_URL}/{username}/diary/films/for/{year}/",
        f"{BASE_URL}/{username}/films/diary/for/{year}/",
    ]


def _page_url(base: str, page: int) -> str:
    if page <= 1:
        return base
    return f"{base.rstrip('/')}/page/{page}/"


def _default_fetch(url: str, timeout: int) -> FetchedPage:
    global _safari, _fetcher_name
    started = time.perf_counter()
    with _session_lock:
        if _safari is None and _fetcher_name != "urllib-fallback":
            try:
                from curl_cffi import requests as cffi_requests

                session = cffi_requests.Session(impersonate=os.getenv("LETTERBOXD_SAFARI_IMPERSONATE", "safari"))
                session.headers.update(HEADERS)
                _safari = session
                _fetcher_name = "curl_cffi:safari"
            except Exception:
                _fetcher_name = "urllib-fallback"
                _safari = False
    if _safari:
        response = _safari.get(url, timeout=timeout)
        headers = {str(k): str(v) for k, v in dict(response.headers).items()}
        return FetchedPage(
            status_code=int(response.status_code),
            text=response.text or "",
            headers=headers,
            elapsed_ms=int((time.perf_counter() - started) * 1000),
            fetcher=_fetcher_name,
            url=url,
        )

    request = Request(url, headers=HEADERS)
    try:
        with urlopen(request, timeout=timeout) as response:  # noqa: S310 - fixed Letterboxd host
            body = response.read().decode("utf-8", "replace")
            status = int(getattr(response, "status", 200))
            headers = {str(k): str(v) for k, v in response.headers.items()}
    except Exception as exc:
        status = int(getattr(exc, "code", 0) or 0)
        raw = exc.read() if hasattr(exc, "read") else b""
        body = raw.decode("utf-8", "replace") if isinstance(raw, bytes) else str(raw or "")
        headers = {}
        if status == 0:
            raise DiaryYearError(
                "scrape_failed",
                f"Letterboxd request failed for {url}",
                {"url": url, "error": type(exc).__name__},
            ) from exc
    return FetchedPage(
        status_code=status,
        text=body,
        headers=headers,
        elapsed_ms=int((time.perf_counter() - started) * 1000),
        fetcher="urllib",
        url=url,
    )


def _classify(page: FetchedPage) -> str:
    if page.status_code == 404 or "page not found" in _title_of(page.text).lower():
        return "not_found"
    if page.status_code == 429:
        return "rate_limited"
    if page.status_code == 403 or _is_cloudflare(page.text):
        return "blocked"
    if page.status_code != 200:
        return "other"
    if _is_private(page.text):
        return "private"
    return "ok"


def parse_rss(xml_text: str, year: int) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Turn a Letterboxd profile RSS document into diary rows for one year."""
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError as exc:
        raise DiaryYearError("scrape_failed", "Letterboxd RSS was not valid XML.", {"error": str(exc)}) from exc
    items = root.findall("./channel/item")
    entries: list[dict[str, Any]] = []
    for item in items:
        watch_date = (item.findtext(f"{LB_NS}watchedDate") or "").strip()
        if not watch_date.startswith(str(year)):
            continue
        title = (item.findtext(f"{LB_NS}filmTitle") or "").strip()
        if not title:
            raw_title = item.findtext("title") or ""
            title = re.sub(r", \d{4}.*$", "", raw_title).strip()
        if not title:
            continue
        year_text = (item.findtext(f"{LB_NS}filmYear") or "").strip()
        release_year = int(year_text) if year_text.isdigit() else None
        rating_text = (item.findtext(f"{LB_NS}memberRating") or "").strip()
        rating: Optional[float] = None
        if rating_text:
            try:
                rating = float(rating_text)
            except ValueError:
                rating = None
            else:
                # RSS memberRating is already stars out of 5. 0 means unrated.
                if rating <= 0:
                    rating = None
        rewatch = (item.findtext(f"{LB_NS}rewatch") or "").strip().lower() == "yes"
        link = (item.findtext("link") or "").strip()
        slug_match = re.search(r"/film/([^/?#]+)/?", link)
        slug = slug_match.group(1) if slug_match else ""
        film_url = f"{BASE_URL}/film/{slug}/" if slug else link
        description = item.findtext("description") or ""
        poster_match = re.search(r"""<img[^>]+src=["']([^"']+)["']""", description)
        entries.append({
            "title": title,
            "release_year": release_year,
            "watch_date": watch_date,
            "rating": rating,
            "rewatch": rewatch,
            "film_url": film_url,
            "slug": slug,
            "poster_url": poster_match.group(1) if poster_match else None,
        })
    dates = [str(row["watch_date"]) for row in entries if row.get("watch_date")]
    film_items = sum(
        1 for item in items
        if item.findtext(f"{LB_NS}filmTitle") or item.findtext(f"{LB_NS}watchedDate")
    )
    # 11-49 films can only come from the older, longer feed, so nothing was cut off.
    partial = film_items == RSS_FEED_CAP or film_items >= RSS_FEED_CAP_OLD
    coverage = {
        "source": "rss",
        "partial": partial,
        "feed_items": len(items),
        "film_items": film_items,
        "diary_entries": len(entries),
        "oldest_watch": min(dates) if dates else None,
        "newest_watch": max(dates) if dates else None,
        "capped_at": RSS_FEED_CAP,
    }
    return entries, coverage


def _parse_iso(value: str) -> Optional[date]:
    try:
        year, month, day = (int(part) for part in value[:10].split("-"))
        return date(year, month, day)
    except (TypeError, ValueError):
        return None


def _rating_value(row: dict[str, Any]) -> Optional[float]:
    """Diary `rating` wins. Missing and 0 are unrated. `rating_fixed` fills a missing rating."""
    rating = row.get("rating")
    counted = _counted_rating(rating)
    if counted is not None:
        return counted
    if isinstance(rating, (int, float)) and not isinstance(rating, bool):
        return None
    return _counted_rating(row.get("rating_fixed"))


def _names(value: Any) -> list[str]:
    if isinstance(value, str) and value.strip():
        return [value.strip()]
    if not isinstance(value, list):
        return []
    names: list[str] = []
    for item in value:
        if isinstance(item, str) and item.strip():
            names.append(item.strip())
        elif isinstance(item, dict):
            name = item.get("name")
            if isinstance(name, str) and name.strip():
                names.append(name.strip())
    return names


def _credit_names(row: dict[str, Any], field: str) -> list[str]:
    names = _names(row.get(field))
    if names:
        return names
    if field == "directors":
        return _names(row.get("director"))
    if field == "cast":
        return _names(row.get("actors") or row.get("actor"))
    return []


def _top_name(entries: list[dict[str, Any]], field: str, *, shorter_span: bool) -> Optional[dict[str, Any]]:
    groups: dict[str, dict[str, Any]] = {}
    for row in entries:
        seen: set[str] = set()
        watch = str(row.get("watch_date") or "")[:10]
        for name in _credit_names(row, field):
            if name in seen:
                continue
            seen.add(name)
            bucket = groups.setdefault(name, {"count": 0, "dates": []})
            bucket["count"] += 1
            if _parse_iso(watch):
                bucket["dates"].append(watch)
    if not groups:
        return None

    def sort_key(item: tuple[str, dict[str, Any]]) -> tuple[Any, ...]:
        name, bucket = item
        dates = sorted(bucket["dates"])
        span = 10**9
        if len(dates) >= 2:
            start = _parse_iso(dates[0])
            end = _parse_iso(dates[-1])
            if start and end:
                span = (end - start).days
        elif dates:
            span = 0
        if shorter_span:
            return (-bucket["count"], span, name.casefold())
        return (-bucket["count"], name.casefold())

    name, bucket = sorted(groups.items(), key=sort_key)[0]
    return {"name": name, "count": bucket["count"]}


def _film_ref(row: dict[str, Any]) -> dict[str, Any]:
    runtime = row.get("runtime")
    poster = row.get("tmdb_poster") if isinstance(row.get("tmdb_poster"), str) else None
    if poster is None and isinstance(row.get("poster_path"), str):
        poster = row.get("poster_path")
    return {
        "title": row.get("title"),
        "release_year": row.get("release_year"),
        "watch_date": row.get("watch_date"),
        "rating": _rating_value(row),
        "rewatch": row.get("rewatch") if isinstance(row.get("rewatch"), bool) else None,
        "film_url": row.get("film_url"),
        "slug": row.get("slug"),
        "poster_url": row.get("poster_url") if isinstance(row.get("poster_url"), str) else None,
        "tmdb_poster": poster,
        "runtime": int(runtime) if isinstance(runtime, (int, float)) and runtime else None,
    }


def _longest_streak(dates: list[str]) -> Optional[dict[str, Any]]:
    unique = sorted({day for day in dates if _parse_iso(day)})
    if not unique:
        return None
    best = (1, unique[0], unique[0])
    run_start = unique[0]
    run_days = 1
    previous = _parse_iso(unique[0])
    for raw in unique[1:]:
        current = _parse_iso(raw)
        if previous and current and (current - previous).days == 1:
            run_days += 1
        else:
            if run_days > best[0]:
                best = (run_days, run_start, unique[unique.index(raw) - 1])
            run_start = raw
            run_days = 1
        previous = current
    if run_days > best[0]:
        best = (run_days, run_start, unique[-1])
    return {"days": best[0], "start": best[1], "end": best[2]}


def _heart_count(entries: list[dict[str, Any]]) -> Optional[int]:
    flags: list[bool] = []
    for row in entries:
        flag = None
        for key in ("liked", "heart", "is_liked"):
            if isinstance(row.get(key), bool):
                flag = row[key]
                break
        if flag is not None:
            flags.append(flag)
    if not flags:
        return None
    return sum(1 for flag in flags if flag)


def compute_year_stats(entries: list[dict[str, Any]]) -> dict[str, Any]:
    ratings = [value for row in entries if (value := _rating_value(row)) is not None]
    months: dict[str, int] = {}
    by_film: dict[str, dict[str, Any]] = {}
    for row in entries:
        watch_date = str(row.get("watch_date") or "")
        if len(watch_date) >= 7:
            month = watch_date[:7]
            months[month] = months.get(month, 0) + 1
        key = str(row.get("slug") or row.get("film_url") or row.get("title") or "").lower()
        counted = _counted_rating(row.get("rating"))
        bucket = by_film.setdefault(key, {"title": row.get("title"), "count": 0, "film_url": row.get("film_url"), "rating": counted})
        bucket["count"] += 1
        if counted is not None:
            bucket["rating"] = counted
    busiest = None
    if months:
        busiest = sorted(months.items(), key=lambda item: (-item[1], item[0]))[0][0]
    average = None
    if ratings:
        average = round(sum(ratings) / len(ratings), 2)
    top_rated = sorted(
        [row for row in entries if _counted_rating(row.get("rating")) is not None],
        key=lambda row: (-float(row["rating"]), str(row.get("title") or "")),
    )
    seen: set[str] = set()
    highlights: list[dict[str, Any]] = []
    for row in top_rated:
        key = str(row.get("slug") or row.get("title"))
        if key in seen:
            continue
        seen.add(key)
        highlights.append({
            "title": row.get("title"),
            "release_year": row.get("release_year"),
            "rating": row.get("rating"),
            "watch_date": row.get("watch_date"),
            "film_url": row.get("film_url"),
            "poster_url": row.get("poster_url"),
        })
        if len(highlights) >= 5:
            break
    dated = [(index, row) for index, row in enumerate(entries) if _parse_iso(str(row.get("watch_date") or "")[:10])]
    dated.sort(key=lambda item: (str(item[1]["watch_date"])[:10], -item[0]))
    dates = [str(row["watch_date"])[:10] for _index, row in dated]
    known_rewatches = [row.get("rewatch") for row in entries if isinstance(row.get("rewatch"), bool)]
    rewatch_known = len(known_rewatches) == len(entries)
    day_counts: dict[str, int] = {}
    for day in dates:
        day_counts[day] = day_counts.get(day, 0) + 1
    busiest_day = None
    if day_counts:
        day, count = sorted(day_counts.items(), key=lambda item: (-item[1], item[0]))[0]
        busiest_day = {"date": day, "count": count}
    runtimes = [row for row in entries if isinstance(row.get("runtime"), (int, float)) and row.get("runtime")]
    longest = sorted(runtimes, key=lambda row: (-int(row["runtime"]), str(row.get("title") or "")))[0] if runtimes else None
    # Same calendar day keeps diary order: a newest-first log puts the earlier watch later in the list.
    first_row = dated[0][1] if dated else None
    last_row = dated[-1][1] if dated else None
    return {
        "entry_count": len(entries),
        "unique_films": len(by_film),
        "rewatch_known": rewatch_known,
        "rewatch_count": sum(1 for value in known_rewatches if value) if rewatch_known else None,
        "rated_count": len(ratings),
        "average_rating": average,
        "busiest_month": busiest,
        "busiest_month_count": months.get(busiest) if busiest else None,
        "busiest_day": busiest_day,
        "first_watch": dates[0] if dates else None,
        "last_watch": dates[-1] if dates else None,
        "first_film": _film_ref(first_row) if first_row else None,
        "last_film": _film_ref(last_row) if last_row else None,
        "top_director": _top_name(entries, "directors", shorter_span=True),
        "top_actor": _top_name(entries, "cast", shorter_span=False),
        "top_genre": _top_name(entries, "genres", shorter_span=False),
        "longest_streak": _longest_streak(dates),
        "five_star_count": sum(1 for row in entries if _rating_value(row) == 5),
        "longest_film": _film_ref(longest) if longest else None,
        "heart_count": _heart_count(entries),
        "top_rated": highlights,
    }


def _highlight_signature(rows: list[Any]) -> list[tuple[Any, ...]]:
    signature = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        signature.append((row.get("title"), row.get("watch_date"), row.get("rating"), row.get("film_url")))
    return signature


def merge_top_rated_posters(previous: list[Any], fresh: list[Any]) -> list[dict[str, Any]]:
    """Keep a poster already stored for the same film when a rebuild has none.

    URL and source stay a pair decided by the URL host. A stored Letterboxd
    poster (a ltrbxd.com URL) beats a fresh TMDB one, and a TMDB URL is never
    kept or labelled as Letterboxd.
    """
    from app.services.letterboxd_posters import truthful_poster_source

    def honest(row: dict[str, Any]) -> tuple[Optional[str], Optional[str]]:
        url = row.get("poster_url") if isinstance(row.get("poster_url"), str) and row.get("poster_url").strip() else None
        if not url:
            return None, None
        return url, truthful_poster_source(url, row.get("poster_source"))

    index: dict[tuple[Any, ...], dict[str, Any]] = {}
    for row in previous:
        if isinstance(row, dict):
            index[(row.get("title"), row.get("watch_date"), row.get("film_url"))] = row
    merged: list[dict[str, Any]] = []
    for row in fresh:
        if not isinstance(row, dict):
            continue
        item = dict(row)
        item_url, item_source = honest(item)
        earlier = index.get((item.get("title"), item.get("watch_date"), item.get("film_url")))
        if earlier:
            earlier_url, earlier_source = honest(earlier)
            if earlier_url and (
                not item_url or (earlier_source == "letterboxd" and item_source != "letterboxd")
            ):
                item_url, item_source = earlier_url, earlier_source
        if item_url:
            item["poster_url"] = item_url
            item["poster_source"] = item_source
        elif "poster_source" in item:
            item["poster_source"] = item_source
        merged.append(item)
    return merged


def stored_diary_needs_rescrape(entries: list[dict[str, Any]]) -> bool:
    """True when a stored star might still be a doubled rating of 2.5 or below.

    The buggy parser halved a 0–10 rateit value only when it was above 5, so a
    stored 5.0 is either a real 5 (raw 10) or a real 2.5 (raw 5). The files do
    not keep that raw value. 3.5 and 4.5 are only raw 7 and 9, so they are not
    ambiguous. A 0.5, 1.5, or 2.5 cannot come from that parser, so a file that
    contains one was parsed on the star scale and does not need a rescrape.
    """
    keys: list[float] = []
    for row in entries:
        number = _counted_rating(row.get("rating"))
        if number is not None:
            keys.append(round(number, 1))
    if any(key in _STAR_SCALE_PROOF for key in keys):
        return False
    return any(key in _AMBIGUOUS_STARS for key in keys)


def repair_stored_diary(payload: dict[str, Any]) -> dict[str, Any]:
    """Null unrated 0.0 ratings and recompute rating stats. Do not guess the rest.

    Stored diaries have no raw 0–10 value. 0.0 is an empty widget. 1 through 5
    can be a real star or a doubled rating of 2.5 or below, so those numbers
    stay until a residential rescrape. ``needs_rescrape`` records that.
    """
    entries = payload.get("entries")
    if not isinstance(entries, list):
        return payload
    diary_rows = [row for row in entries if isinstance(row, dict)]
    for row in diary_rows:
        rating = row.get("rating")
        if isinstance(rating, bool):
            continue
        if isinstance(rating, (int, float)) and float(rating) <= 0:
            row["rating"] = None
    stats = payload.get("stats")
    if isinstance(stats, dict):
        fresh = compute_year_stats(diary_rows)
        old_top = stats.get("top_rated") if isinstance(stats.get("top_rated"), list) else []
        if _highlight_signature(old_top) != _highlight_signature(fresh["top_rated"]):
            stats["top_rated"] = merge_top_rated_posters(old_top, fresh["top_rated"])
        stats["rated_count"] = fresh["rated_count"]
        stats["average_rating"] = fresh["average_rating"]
    payload["needs_rescrape"] = stored_diary_needs_rescrape(diary_rows)
    return payload


def _tmdb_poster(title: str, year: Optional[int]) -> Optional[str]:
    """Last-resort TMDB poster. Requires an exact release-year match.

    Search hits whose ``release_date`` year differs from the film year are
    skipped, so a same-title neighbour cannot supply the poster.
    """
    from app.services.letterboxd_posters import parse_release_year, tmdb_year_matches

    key = os.getenv("TMDB_API_KEY", "").strip()
    film_year = parse_release_year(year)
    if not key or not title or film_year is None:
        return None
    cache_key = (title.strip().lower(), film_year)
    with _lock:
        cached = _film_cache.get(cache_key)
    if cached is not None:
        return cached.get("poster_url")
    params = {"query": title, "api_key": key, "year": str(film_year)}
    url = "https://api.themoviedb.org/3/search/movie?" + urlencode(params)
    poster_url = None
    try:
        request = Request(url, headers={"Accept": "application/json"})
        with urlopen(request, timeout=8) as response:  # noqa: S310 - TMDB search URL
            payload = json.loads(response.read().decode("utf-8"))
        for result in payload.get("results") or []:
            if not isinstance(result, dict):
                continue
            if not tmdb_year_matches(film_year, result.get("release_date")):
                continue
            path = result.get("poster_path")
            if isinstance(path, str) and path:
                poster_url = "https://image.tmdb.org/t/p/w342" + path
                break
    except Exception:
        poster_url = None
    with _lock:
        _film_cache[cache_key] = {"poster_url": poster_url}
    return poster_url


def _attach_posters(stats: dict[str, Any]) -> None:
    """Fill blank top-rated posters from TMDB only when Letterboxd left them empty."""
    for row in stats.get("top_rated") or []:
        if not isinstance(row, dict) or row.get("poster_url"):
            continue
        poster = _tmdb_poster(str(row.get("title") or ""), row.get("release_year"))
        if poster:
            row["poster_url"] = poster
            row["poster_source"] = "tmdb"


def scrape_diary_year(
    username: str,
    year: int,
    *,
    fetch: Optional[Fetch] = None,
    sleeper: Callable[[float], None] = time.sleep,
    deadline_seconds: float = DEADLINE_SECONDS,
    allow_rss: bool = True,
    page_delay: float = PAGE_DELAY_SECONDS,
    attach_posters: bool = True,
) -> dict[str, Any]:
    fetch = fetch or _default_fetch
    started = time.perf_counter()
    deadline = started + deadline_seconds
    attempts: list[dict[str, Any]] = []
    chosen: Optional[tuple[str, list[dict[str, Any]], int, FetchedPage]] = None
    blocked: list[dict[str, Any]] = []

    for base in _base_urls(username, year):
        if time.perf_counter() > deadline:
            raise DiaryYearError("timeout", "Diary fetch timed out before the first page finished.", {"attempts": attempts})
        page = fetch(base, PAGE_TIMEOUT_SECONDS)
        info = evidence_for(page)
        attempts.append(info)
        kind = _classify(page)
        if kind == "blocked":
            blocked.append(info)
            continue
        if kind == "rate_limited":
            raise DiaryYearError("rate_limited", "Letterboxd rate limited the diary request.", {"attempts": attempts})
        if kind == "private":
            raise DiaryYearError("private_diary", "Letterboxd says this diary is private.", {"attempts": attempts})
        if kind == "not_found":
            continue
        if kind != "ok":
            continue
        rows, last_page = parse_diary_html(page.text)
        if rows or _looks_like_diary(page.text):
            chosen = (base, rows, last_page, page)
            break

    if chosen is None:
        if blocked and not allow_rss:
            raise DiaryYearError(
                "scrape_blocked",
                "Letterboxd blocked the diary request before any films could be read.",
                {"attempts": attempts, "blocked": blocked},
            )
        if blocked:
            rss_url = f"{BASE_URL}/{username}/rss/"
            if time.perf_counter() > deadline:
                raise DiaryYearError("timeout", "Diary fetch timed out before the RSS fallback.", {"attempts": attempts, "blocked": blocked})
            rss_page = fetch(rss_url, PAGE_TIMEOUT_SECONDS)
            rss_info = evidence_for(rss_page)
            attempts.append(rss_info)
            rss_kind = _classify(rss_page)
            if rss_kind == "ok" and (rss_page.text or "").lstrip().startswith("<?xml"):
                entries, coverage = parse_rss(rss_page.text, year)
                coverage["diary_html_blocked"] = True
                payload = _payload(
                    username, year, entries,
                    [{"page": 1, "count": len(entries), "url": rss_url, "elapsed_ms": rss_page.elapsed_ms}],
                    started, attempts, cached=False, source="rss", coverage=coverage,
                    attach_posters=attach_posters,
                )
                return payload
            if rss_kind == "not_found":
                raise DiaryYearError("user_not_found", f"Letterboxd has no public diary for @{username}.", {"attempts": attempts, "blocked": blocked})
            blocked.append(rss_info)
            raise DiaryYearError(
                "scrape_blocked",
                "Letterboxd blocked the diary request before any films could be read.",
                {"attempts": attempts, "blocked": blocked},
            )
        if attempts and all(item.get("http_status") == 404 or "not found" in str(item.get("page_title") or "").lower() for item in attempts):
            raise DiaryYearError("user_not_found", f"Letterboxd has no public diary for @{username}.", {"attempts": attempts})
        return _payload(username, year, [], [], started, attempts, cached=False, attach_posters=attach_posters)

    base, rows, reported_last, first_page = chosen
    pages = [{"page": 1, "count": len(rows), "url": base, "elapsed_ms": first_page.elapsed_ms}]
    entries = list(rows)
    last_page = min(reported_last, MAX_PAGES)
    for number in range(2, last_page + 1):
        if time.perf_counter() > deadline:
            raise DiaryYearError(
                "timeout",
                f"Diary fetch timed out after page {number - 1}.",
                {"attempts": attempts, "pages": pages, "entries_so_far": len(entries)},
            )
        sleeper(page_delay)
        url = _page_url(base, number)
        page = fetch(url, PAGE_TIMEOUT_SECONDS)
        info = evidence_for(page)
        attempts.append(info)
        kind = _classify(page)
        if kind == "blocked":
            raise DiaryYearError(
                "scrape_blocked",
                f"Letterboxd blocked diary page {number}.",
                {"attempts": attempts, "pages": pages},
            )
        if kind == "rate_limited":
            raise DiaryYearError("rate_limited", f"Letterboxd rate limited diary page {number}.", {"attempts": attempts, "pages": pages})
        if kind != "ok":
            break
        page_rows, _ = parse_diary_html(page.text)
        pages.append({"page": number, "count": len(page_rows), "url": url, "elapsed_ms": page.elapsed_ms})
        if not page_rows:
            break
        entries.extend(page_rows)

    entries = [row for row in entries if not row.get("watch_date") or str(row["watch_date"]).startswith(str(year))]
    coverage = None
    if reported_last > MAX_PAGES:
        coverage = {
            "source": "diary_html",
            "partial": True,
            "diary_entries": len(entries),
            "pages_capped": MAX_PAGES,
        }
    return _payload(
        username, year, entries, pages, started, attempts,
        cached=False, coverage=coverage, attach_posters=attach_posters,
    )


def _payload(
    username: str,
    year: int,
    entries: list[dict[str, Any]],
    pages: list[dict[str, Any]],
    started: float,
    attempts: list[dict[str, Any]],
    *,
    cached: bool,
    source: str = "diary_html",
    coverage: Optional[dict[str, Any]] = None,
    attach_posters: bool = True,
) -> dict[str, Any]:
    stats = compute_year_stats(entries)
    # Laptop scrape/import only. A page view must not call TMDB per film.
    if attach_posters:
        _attach_posters(stats)
    payload: dict[str, Any] = {
        "ok": True,
        "cached": cached,
        "username": username,
        "year": year,
        "source": source,
        "fetch_ms": 0 if cached else int((time.perf_counter() - started) * 1000),
        "fetcher": attempts[-1]["fetcher"] if attempts else None,
        "pages": pages,
        "page_count": len(pages),
        "stats": stats,
        "entries": entries,
        "attempts": attempts,
    }
    if coverage is not None:
        payload["coverage"] = coverage
    elif source == "diary_html":
        payload["coverage"] = {"source": "diary_html", "partial": False, "diary_entries": len(entries)}
    return payload


def _unavailable(username: str, year: int, message: str) -> dict[str, Any]:
    """A username with no prepared diary and no readable RSS. This is a result, not a failure."""
    return {
        "ok": True,
        "cached": False,
        "username": username,
        "year": year,
        "source": "unavailable",
        "fetch_ms": 0,
        "fetcher": None,
        "pages": [],
        "page_count": 0,
        "stats": compute_year_stats([]),
        "entries": [],
        "coverage": {"source": "unavailable", "partial": False, "diary_entries": 0},
        "message": message,
    }


def fetch_public_rss_year(
    username: str,
    year: int,
    *,
    fetch: Optional[Fetch] = None,
) -> dict[str, Any]:
    """RSS only. Diary HTML is not requested: datacenter hosts get a Cloudflare challenge."""
    fetch = fetch or _default_fetch
    url = f"{BASE_URL}/{username}/rss/"
    started = time.perf_counter()
    try:
        page = fetch(url, PAGE_TIMEOUT_SECONDS)
    except DiaryYearError:
        return _unavailable(
            username,
            year,
            f"No prepared 2026 diary for @{username}, and the public RSS could not be read. Upload a Letterboxd ZIP for the full year.",
        )
    if _classify(page) != "ok" or not (page.text or "").lstrip().startswith("<?xml"):
        return _unavailable(
            username,
            year,
            f"No prepared 2026 diary for @{username}, and Letterboxd did not return a public RSS feed. Upload a Letterboxd ZIP for the full year.",
        )
    entries, coverage = parse_rss(page.text, year)
    return _payload(
        username,
        year,
        entries,
        [{"page": 1, "count": len(entries), "url": url, "elapsed_ms": page.elapsed_ms}],
        started,
        [evidence_for(page)],
        cached=False,
        source="rss",
        coverage=coverage,
        attach_posters=False,
    )


def get_year_wrapped(
    username: str,
    year: int = WRAPPED_YEAR,
    *,
    fetch: Optional[Fetch] = None,
    sleeper: Callable[[float], None] = time.sleep,
) -> dict[str, Any]:
    """Prepared diary first, then the public RSS. No diary HTML and no TMDB on this path."""
    del sleeper  # The public path makes one RSS request and does not paginate.
    stored = load_stored_year(username, year)
    if stored is not None:
        return stored
    key = f"{username}:{year}"
    now = time.time()
    with _lock:
        cached = _cache.get(key)
        if cached and now - cached[0] < CACHE_TTL_SECONDS:
            payload = dict(cached[1])
            payload["cached"] = True
            payload["fetch_ms"] = 0
            return payload
        event = _inflight.get(key)
        if event is None:
            event = threading.Event()
            _inflight[key] = event
            owner = True
        else:
            owner = False
    if not owner:
        finished = event.wait(DEADLINE_SECONDS + 5)
        with _lock:
            shared = _inflight_box.get(key)
        if isinstance(shared, dict) and shared.get("ok") is True:
            payload = dict(shared)
            payload["cached"] = True
            payload["deduped"] = True
            return payload
        if isinstance(shared, DiaryYearError):
            raise shared
        if not finished:
            raise DiaryYearError("timeout", "Timed out waiting for the diary fetch already in progress.")
        raise DiaryYearError("scrape_failed", "The in-flight diary fetch did not produce a result.")

    try:
        payload = fetch_public_rss_year(username, year, fetch=fetch)
        with _lock:
            _cache[key] = (time.time(), payload)
            _inflight_box[key] = payload
        return payload
    except DiaryYearError as exc:
        with _lock:
            _inflight_box[key] = exc
        raise
    finally:
        event.set()
        with _lock:
            _inflight.pop(key, None)


def parse_this_year_count(html: str) -> Optional[int]:
    """The profile's "This year" statistic: diary logs in the current calendar year."""
    soup = BeautifulSoup(html or "", "html.parser")
    for label in soup.select(".definition"):
        if label.get_text(strip=True).lower() != "this year":
            continue
        value = label.parent.select_one(".value") if label.parent is not None else None
        digits = value.get_text(strip=True).replace(",", "") if value is not None else ""
        if digits.isdigit():
            return int(digits)
    return None


def _current_year() -> int:
    return datetime.now(timezone.utc).year


def _profile_year_count(username: str, year: int, fetch: Fetch) -> Optional[int]:
    """Exact count from the profile page, or None. Never raises: datacenter hosts are often challenged."""
    if _current_year() != year:
        return None  # "This year" on the page would be another year's number.
    try:
        page = fetch(f"{BASE_URL}/{username}/", PROFILE_TIMEOUT_SECONDS)
        kind = _classify(page)
        count = parse_this_year_count(page.text) if kind == "ok" else None
    except Exception as exc:
        logger.info("year teaser: profile page failed (%s)", type(exc).__name__)
        return None
    logger.info("year teaser: profile page %s, count %s", kind, "read" if count is not None else "missing")
    return count


def get_year_teaser(username: str, year: int = WRAPPED_YEAR, *, fetch: Optional[Fetch] = None) -> dict[str, Any]:
    """Count this year's diary logs for the waitlist teaser. Exact, or no number at all.

    A stored full diary gives the exact count. Otherwise the profile RSS is read:
    a feed that is not full holds every log. A full feed is cut off, so the profile
    page is tried, and when that is blocked film_count is None with capped=True.
    The full year comes later from the residential worker.
    """
    stored = load_stored_year(username, year)
    if stored is not None:
        count = int((stored.get("stats") or {}).get("entry_count") or len(stored.get("entries") or []))
        return {"ok": True, "username": username, "year": year, "film_count": count, "capped": False, "source": "stored"}
    key = f"{username}:{year}"
    with _lock:
        cached = _teaser_cache.get(key)
        if cached and time.time() - cached[0] < TEASER_TTL_SECONDS:
            return dict(cached[1])

    fetch = fetch or _default_fetch
    page = fetch(f"{BASE_URL}/{username}/rss/", PAGE_TIMEOUT_SECONDS)
    kind = _classify(page)
    if kind == "not_found":
        raise DiaryYearError("user_not_found", f"Letterboxd has no profile named @{username}.", {"attempts": [evidence_for(page)]})
    if kind != "ok" or not (page.text or "").lstrip().startswith("<?xml"):
        raise DiaryYearError(
            "teaser_unavailable",
            "Letterboxd did not return this profile's feed right now.",
            {"attempts": [evidence_for(page)]},
        )
    entries, coverage = parse_rss(page.text, year)
    count: Optional[int] = len(entries)
    source = "rss"
    if coverage["partial"]:
        count = _profile_year_count(username, year, fetch)
        if count is not None:
            source = "profile"
    result = {
        "ok": True,
        "username": username,
        "year": year,
        "film_count": count,
        "capped": count is None,
        "newest_watch": coverage["newest_watch"],
        "source": source,
    }
    with _lock:
        _teaser_cache[key] = (time.time(), result)
    return dict(result)
