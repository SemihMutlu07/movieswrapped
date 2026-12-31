"""Multi-seed year batch for the laptop. Not a server route.

Letterboxd challenges datacenter IPs. Run this from the home network, one user
at a time (4s between pages, 6s between users, 90s then one retry when a diary
is challenged or rate limited).

Three failed users in a row stop the scrape. Finished users are enriched and
saved every 20 users, so a rerun of the same command picks up where it stopped.
A diary with a failed or empty later page is reported as partial and not stored.

    cd backend
    python -m app.services.batch_year \\
        --seeds semihmutsuz,watchthemengo,mertefesenturk \\
        --include-waitlist --year 2026 --dry-run

    python -m app.services.batch_year \\
        --seeds semihmutsuz,watchthemengo,mertefesenturk \\
        --include-waitlist --year 2026

``--dry-run`` reads the waitlist and each seed's followers and prints counts.
It does not write the checkpoint, the JSON store, or Supabase. A real run reads
the followers again.

Target set = seeds + year_requests usernames (except status removed) + followers
of each seed, deduped. A stored full diary younger than ``--fresh-days`` (default
7) is not scraped again unless ``--force``. Accounts with 0–4 dated entries still
get one profile request so a short diary can be told apart from an account that
logs films without dates. ``--activity-fallback`` then reads the activity feed
(newest first, stop at 8 pages or the first page older than the year).

Activity time is when the film was logged (UTC), not a backdated diary date.
Likes, lists, and reviews that are not also a watch are ignored. The feed can
truncate a busy account. The profile "Films" number is all-time, not the year.

Posters: one Letterboxd film page per slug that is not already cached
(PosterResolver). TMDB runtime / directors / top cast / genres go through the
disk-cached tmdb client, once per slug, and only fill a poster the film page
did not give. Every diary entry gets that poster, not only the top 5.
Ratings come from ``diary_year._rating`` inside the diary scrape. This command
does not parse them again.

``--store json`` writes the static files only, ``supabase`` upserts only,
``both`` (default) does both. Apply migration 014 (already on mw_new) and
``016_year_wrapped_attempt.sql`` by hand before ``--store supabase`` or
``both``. A failed attempt writes status and last_error and does not replace
a payload that already has entries.

Waitlist only, from the home network (reads year_requests, writes nothing)::

    cd backend
    python -m app.services.batch_year --include-waitlist --year 2026 --dry-run

Same usernames, Supabase only, resumable::

    python -m app.services.batch_year --include-waitlist --year 2026 --store supabase

Catch-up touches only users with no year_wrapped row or a failed/needs_rescrape one.
A refresh re-scrapes every diary older than a day. Rerun the same command to resume::

    python -m app.services.batch_year --include-waitlist --year 2026 --store both --missing-only
    python -m app.services.batch_year --include-waitlist --year 2026 --store both --fresh-days 1
"""

from __future__ import annotations

import argparse
import asyncio
import copy
import fcntl
import json
import logging
import os
import re
import sys
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable, Iterator, Optional

from app.services.year_store import (
    apply_wrap_result,
    attempt_bucket,
    load_films_sync,
    load_wraps_sync,
    merge_film,
    payload_is_good,
)
from app.services.diary_year import (
    BASE_URL,
    MAX_PAGES,
    PAGE_TIMEOUT_SECONDS,
    DiaryYearError,
    FetchedPage,
    _classify,
    compute_year_stats,
    parse_diary_html,
    scrape_diary_year,
    store_root,
    stored_year_path,
    write_stored_year,
)
from app.services.follower_refresh import (
    PAGE_ATTEMPTS,
    PAGE_RETRY_DELAY_SECONDS,
    chrome131_fetch,
    read_followers,
)
from app.services.reviews import attach_reviews
from app.services.letterboxd_posters import (
    FILM_DELAY_SECONDS,
    LetterboxdBlocked,
    MAX_CONSECUTIVE_BLOCKS,
    PosterResolver,
    film_slug,
    is_letterboxd_poster_url,
    poster_source_for_url,
    tmdb_poster_denylist,
    tmdb_year_matches,
    truthful_poster_source,
)

logger = logging.getLogger("letterboxd_wrapped.batch_year")

USER_RE = re.compile(r"^[a-z0-9_]{1,30}$")
CHECKPOINT_VERSION = 1
TINY_MAX = 4
# Home pilot, Dec 10: 1.5s gaps tripped a short burst block; 4s pages / 6s users ran 47 users clean.
BATCH_PAGE_DELAY_SECONDS = 4.0
BATCH_USER_DELAY_SECONDS = 6.0
# Stop the run after this many users in a row fail on a block, rate limit, or network error.
MAX_FAILURES_IN_A_ROW = 3
# Enrich and save this many users at a time.
SAVE_EVERY = 20
RETRYABLE = ("scrape_blocked", "rate_limited", "network_error")
# --missing-only leaves every other stored status untouched.
RETRY_STATUSES = ("failed", "needs_rescrape")
FILMS_GAP = 5
ACTIVITY_PAGE_CAP = 8
ASSUMED_DIARY_PAGES = 2
FRESH_DAYS = 7
FILM_META_NAME = "film_meta.json"
SKIP_INDEX = {"index.json", "last_report.json", "last_poster_enrich_report.json"}
STATUS_ORDER = (
    "scrape_blocked",
    "partial",
    "private_or_missing",
    "diary_not_used",
    "empty_year",
    "tiny",
    "no_ratings",
    "no_reviews",
    "ok",
)
ACTIVITY_ACCURACY = (
    "Activity time is when the film was logged (UTC), not a backdated diary date. "
    "Likes, lists, and reviews that are not also a watch are ignored. "
    "The feed is newest-first and stops at the first page older than the year or after 8 pages, "
    "so a busy account can be truncated."
)

Fetch = Callable[[str, int], FetchedPage]
Sleeper = Callable[[float], None]


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _parse_stamp(value: Any) -> Optional[datetime]:
    if not isinstance(value, str) or not value:
        return None
    try:
        stamp = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    if stamp.tzinfo is None:
        stamp = stamp.replace(tzinfo=timezone.utc)
    return stamp.astimezone(timezone.utc)


def _stamp_fresh(value: Any, *, now: datetime, fresh_days: int) -> bool:
    stamp = _parse_stamp(value)
    if stamp is None:
        return False
    return now - stamp <= timedelta(days=fresh_days)


def _atomic_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(path)


def _load_json(path: Path) -> dict[str, Any]:
    if not path.is_file():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    return data if isinstance(data, dict) else {}


def clean_username(value: Any) -> Optional[str]:
    name = str(value or "").strip().lstrip("@").lower()
    if USER_RE.match(name):
        return name
    return None


def build_targets(
    seeds: list[str],
    waitlist: list[str],
    followers_by_seed: dict[str, list[str]],
    users: Optional[list[str]] = None,
) -> list[str]:
    """Seeds, then waitlist, then listed users, then each seed's followers. First occurrence wins."""
    ordered: list[str] = []
    seen: set[str] = set()

    def add(value: Any) -> None:
        name = clean_username(value)
        if name and name not in seen:
            seen.add(name)
            ordered.append(name)

    cleaned_seeds = []
    for seed in seeds:
        name = clean_username(seed)
        if name and name not in cleaned_seeds:
            cleaned_seeds.append(name)
        add(seed)
    for name in waitlist:
        add(name)
    for name in users or []:
        add(name)
    for seed in cleaned_seeds:
        for name in followers_by_seed.get(seed) or []:
            add(name)
    return ordered


def read_users_file(path: Path) -> list[str]:
    """One username per line, or a CSV whose first column is the username. Header rows and blanks are skipped."""
    names: list[str] = []
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        first = line.split(",")[0].strip().strip('"')
        name = clean_username(first)
        if name and name not in names and first.lower() not in ("username", "user", "letterboxd"):
            names.append(name)
    return names


def checkpoint_path(year: int) -> Path:
    return store_root() / "_batch" / f"{year}-checkpoint.json"


def batch_lock_path(year: int) -> Path:
    """Shared by ``batch_year`` CLI runs and the opt-in waitlist tick."""
    return store_root() / "_batch" / f"{year}-batch.lock"


@contextmanager
def exclusive_batch_lock(year: int) -> Iterator[bool]:
    path = batch_lock_path(year)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(path, os.O_CREAT | os.O_RDWR, 0o644)
    try:
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            yield False
            return
        try:
            yield True
        finally:
            fcntl.flock(fd, fcntl.LOCK_UN)
    finally:
        os.close(fd)


def report_path(year: int) -> Path:
    return store_root() / "_batch" / f"{year}-report.json"


def work_payload_path(username: str, year: int) -> Path:
    return store_root() / "_batch" / "payloads" / str(year) / f"{username}.json"


def default_film_meta_path() -> Path:
    configured = os.getenv("FILM_META_PATH", "").strip()
    if configured:
        return Path(configured)
    return Path(__file__).resolve().parents[2] / "tmdb_cache" / FILM_META_NAME


def default_poster_cache_path() -> Path:
    configured = os.getenv("LETTERBOXD_POSTER_CACHE", "").strip()
    if configured:
        return Path(configured)
    return Path(__file__).resolve().parents[2] / "tmdb_cache" / "letterboxd_posters.json"


def load_checkpoint(path: Path) -> dict[str, Any]:
    data = _load_json(path)
    if data.get("version") != CHECKPOINT_VERSION:
        return {}
    return data


def is_fresh(payload: Optional[dict[str, Any]], *, now: datetime, fresh_days: int) -> bool:
    if not payload or payload.get("ok") is not True:
        return False
    if payload.get("source") != "diary_html":
        return False
    if (payload.get("coverage") or {}).get("partial"):
        return False
    return _stamp_fresh(payload.get("generated_at"), now=now, fresh_days=fresh_days)


def _read_diary(path: Path) -> Optional[dict[str, Any]]:
    payload = _load_json(path)
    if not payload or payload.get("ok") is not True:
        return None
    if payload.get("source") != "diary_html":
        return None
    if (payload.get("coverage") or {}).get("partial"):
        return None
    return payload


def load_existing(username: str, year: int) -> Optional[dict[str, Any]]:
    """Public JSON if it is a full diary, otherwise the supabase-only work file."""
    public = _read_diary(stored_year_path(username, year))
    if public:
        return public
    return _read_diary(work_payload_path(username, year))


def parse_films_watched_count(html: str) -> Optional[int]:
    """All-time Films statistic. 'This year' is the diary count and is ignored."""
    from bs4 import BeautifulSoup

    soup = BeautifulSoup(html or "", "html.parser")
    for label in soup.select(".definition"):
        if label.get_text(strip=True).lower() != "films":
            continue
        parent = label.parent
        value = parent.select_one(".value") if parent is not None else None
        if value is None:
            value = label.find_previous_sibling(class_="value")
        if value is None:
            continue
        digits = value.get_text(strip=True).replace(",", "")
        if digits.isdigit():
            return int(digits)
    for node in soup.select("h1, h2, h3, .replace-count, .js-list-count"):
        text = " ".join(node.get_text(" ", strip=True).split())
        if "this year" in text.lower():
            continue
        match = re.fullmatch(r"([\d,]+)\s+films", text, re.IGNORECASE)
        if match:
            return int(match.group(1).replace(",", ""))
    return None


def _activity_rating(row) -> Optional[float]:
    node = row.select_one(".rating")
    if node is None:
        return None
    for cls in node.get("class") or []:
        match = re.match(r"rated-(\d+)$", str(cls))
        if match:
            return int(match.group(1)) / 2
    return None


def parse_activity_page(html: str, year: int) -> tuple[list[dict[str, Any]], bool, bool]:
    """Watched rows in ``year``, whether a timestamp is older than the year, and whether any timestamp was seen."""
    from bs4 import BeautifulSoup

    soup = BeautifulSoup(html or "", "html.parser")
    rows = soup.select("section.activity-row, article.activity-row, div.activity-row")
    if not rows:
        rows = soup.select(".activity-summary")
    entries: list[dict[str, Any]] = []
    older = False
    saw_time = False
    start = datetime(year, 1, 1, tzinfo=timezone.utc)
    end = datetime(year + 1, 1, 1, tzinfo=timezone.utc)
    for row in rows:
        summary = row.select_one(".activity-summary") or row
        text = " ".join(summary.get_text(" ", strip=True).lower().split())
        if re.search(r"\brewatched\b", text):
            rewatch = True
        elif re.search(r"\bwatched\b", text):
            rewatch = False
        else:
            continue
        slug = ""
        title = ""
        for anchor in summary.select("a[href]"):
            href = str(anchor.get("href") or "")
            if "/films/" in href:
                continue
            match = re.search(r"/film/([^/?#]+)/?", href)
            if match:
                slug = match.group(1).lower()
                title = anchor.get_text(strip=True)
                break
        time_node = row.select_one("time[datetime]")
        if not slug or time_node is None:
            continue
        raw = str(time_node.get("datetime") or "")
        try:
            when = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        except ValueError:
            continue
        if when.tzinfo is None:
            when = when.replace(tzinfo=timezone.utc)
        when = when.astimezone(timezone.utc)
        saw_time = True
        if when < start:
            older = True
            continue
        if when >= end:
            continue
        entries.append({
            "title": title or slug,
            "release_year": None,
            "watch_date": when.date().isoformat(),
            "rating": _activity_rating(summary),
            "rewatch": rewatch,
            "reviewed": bool(re.search(r"\breviewed\b", text)),
            "film_url": f"{BASE_URL}/film/{slug}/",
            "slug": slug,
            "logged_via": "activity",
        })
    return entries, older, saw_time


def merge_activity(diary_entries: list[dict[str, Any]], activity_entries: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Activity rows whose slug is not already in the diary. Diary dates win."""
    have = {str(row.get("slug") or "").lower() for row in diary_entries}
    have.discard("")
    added: list[dict[str, Any]] = []
    for row in activity_entries:
        slug = str(row.get("slug") or "").lower()
        if not slug or slug in have:
            continue
        have.add(slug)
        added.append(row)
    return added


def _dated_count(payload: dict[str, Any]) -> int:
    coverage = payload.get("coverage") or {}
    if "diary_dated_entries" in coverage:
        try:
            return int(coverage["diary_dated_entries"])
        except (TypeError, ValueError):
            pass
    return len(payload.get("entries") or [])


def classify_account(
    *,
    year: int,
    error_code: Optional[str] = None,
    error_message: str = "",
    partial: bool = False,
    entry_count: int = 0,
    diary_dated: int = 0,
    rated_count: int = 0,
    reviews_known: bool = False,
    review_count: int = 0,
    films_count: Optional[int] = None,
    films_probe: Optional[str] = None,
    activity_checked: bool = False,
    activity_added: int = 0,
    activity_truncated: bool = False,
    activity_blocked: bool = False,
) -> dict[str, str]:
    """One primary status. The reason keeps the other oddities."""
    if error_code in ("scrape_blocked", "rate_limited"):
        return {"status": "scrape_blocked", "reason": error_message or "Letterboxd challenged the diary."}
    if error_code in ("user_not_found", "private_diary"):
        return {"status": "private_or_missing", "reason": error_message or "No public diary."}
    if error_code or partial:
        return {"status": "partial", "reason": error_message or "The diary did not finish, so it was not stored as a full year."}

    suspected = (
        diary_dated <= TINY_MAX
        and films_count is not None
        and films_count >= max(5, diary_dated + FILMS_GAP)
    )
    films_note = ""
    if films_count is not None:
        films_note = f" Profile lists {films_count} films watched (all-time, not {year})."
    elif films_probe == "blocked":
        films_note = " The profile request was challenged, so the all-time film count is unknown."
    elif films_probe == "unparsed":
        films_note = " The profile had no Films statistic, so diary-vs-films could not be checked."

    if activity_added > 0 or (suspected and not activity_checked):
        if activity_added > 0:
            reason = (
                f"Diary had {diary_dated} dated entries in {year}; activity added {activity_added} films logged in {year}. "
                + ACTIVITY_ACCURACY
            )
        elif activity_blocked:
            reason = (
                f"{diary_dated} dated diary entries in {year}.{films_note} "
                "Activity was challenged, so those extra films could not be placed in the year."
            )
        else:
            reason = (
                f"{diary_dated} dated diary entries in {year}.{films_note} "
                "Those extra films are not in the wrap. Re-run with --activity-fallback to read 2026 activity logs. "
                + ACTIVITY_ACCURACY
            )
        if activity_truncated:
            reason += f" The activity walk stopped at {ACTIVITY_PAGE_CAP} pages."
        return {"status": "diary_not_used", "reason": " ".join(reason.split())}

    bits = [f"{entry_count} diary entries in {year}."]
    if films_note:
        bits.append(films_note.strip())
    if activity_checked and films_count is not None and diary_dated <= TINY_MAX:
        bits.append(f"Activity added {activity_added} films logged in {year}.")
        if activity_truncated:
            bits.append(f"Activity stopped at {ACTIVITY_PAGE_CAP} pages.")
        if activity_added == 0 and suspected:
            bits.append("None of the extra all-time films showed up as a 2026 log in the pages that were read.")
    if entry_count and rated_count == 0:
        bits.append("None rated.")
    if entry_count and reviews_known and review_count == 0:
        bits.append("No reviews.")
    reason = " ".join(bit.strip() for bit in bits if bit).strip()

    if entry_count == 0:
        return {"status": "empty_year", "reason": reason or f"0 diary entries in {year}."}
    if entry_count <= TINY_MAX:
        return {"status": "tiny", "reason": reason}
    if rated_count == 0:
        return {"status": "no_ratings", "reason": reason}
    if reviews_known and review_count == 0:
        return {"status": "no_reviews", "reason": reason}
    if not reviews_known:
        reason = (reason + " Reviews were not on the stored rows.").strip()
    return {"status": "ok", "reason": reason}


def _signals(payload: dict[str, Any]) -> dict[str, Any]:
    stats = payload.get("stats") or {}
    entries = payload.get("entries") or []
    coverage = payload.get("coverage") or {}
    reviews_known = bool(entries) and all(isinstance(row.get("reviewed"), bool) for row in entries)
    return {
        "entry_count": int(stats.get("entry_count") if stats.get("entry_count") is not None else len(entries)),
        "diary_dated": _dated_count(payload),
        "rated_count": int(stats.get("rated_count") or 0),
        "reviews_known": reviews_known,
        "review_count": sum(1 for row in entries if row.get("reviewed") is True),
        "films_count": coverage.get("films_watched_count"),
        "films_probe": coverage.get("films_probe"),
        "activity_checked": coverage.get("activity_probe") in ("done", "skipped"),
        "activity_added": int(coverage.get("activity_added") or 0),
        "activity_truncated": bool(coverage.get("activity_truncated")),
        "activity_blocked": coverage.get("activity_probe") == "blocked",
    }


def _profile_count(
    username: str,
    *,
    fetch: Fetch,
    sleeper: Sleeper,
    page_delay: float,
) -> tuple[Optional[int], str]:
    sleeper(page_delay)
    url = f"{BASE_URL}/{username}/"
    try:
        page = fetch(url, 20)
    except Exception:
        return None, "blocked"
    kind = _classify(page)
    if kind in ("blocked", "rate_limited", "other"):
        return None, "blocked"
    if kind != "ok":
        return None, "unparsed"
    count = parse_films_watched_count(page.text)
    if count is None:
        return None, "unparsed"
    return count, "done"


def _activity_url(username: str, number: int) -> str:
    if number <= 1:
        return f"{BASE_URL}/{username}/activity/"
    return f"{BASE_URL}/{username}/activity/page/{number}/"


def _fetch_activity(
    username: str,
    year: int,
    *,
    fetch: Fetch,
    sleeper: Sleeper,
    page_delay: float,
) -> tuple[list[dict[str, Any]], str, bool]:
    found: list[dict[str, Any]] = []
    seen: set[str] = set()
    truncated = False
    for number in range(1, ACTIVITY_PAGE_CAP + 1):
        sleeper(page_delay)
        try:
            page = fetch(_activity_url(username, number), 20)
        except Exception:
            return found, "blocked", truncated
        kind = _classify(page)
        if kind in ("blocked", "rate_limited", "other"):
            return found, "blocked", truncated
        if kind != "ok":
            return found, "done", truncated
        rows, older, saw_time = parse_activity_page(page.text, year)
        for row in rows:
            slug = str(row.get("slug") or "")
            if slug in seen:
                continue
            seen.add(slug)
            found.append(row)
        if older or (not saw_time and not rows):
            return found, "done", truncated
        if number == ACTIVITY_PAGE_CAP:
            truncated = True
    return found, "done", truncated


def widen_small_diary(
    payload: dict[str, Any],
    *,
    year: int,
    fetch: Fetch,
    sleeper: Sleeper,
    page_delay: float,
    activity_fallback: bool,
    force: bool = False,
) -> dict[str, Any]:
    """Profile count, and optionally 2026 activity, for a diary with 0–4 dated entries."""
    coverage = dict(payload.get("coverage") or {})
    dated = _dated_count(payload)
    coverage["diary_dated_entries"] = dated
    payload["coverage"] = coverage
    if dated > TINY_MAX:
        return payload

    probe = coverage.get("films_probe")
    if force or probe != "done":
        count, state = _profile_count(
            str(payload.get("username") or ""),
            fetch=fetch,
            sleeper=sleeper,
            page_delay=page_delay,
        )
        coverage["films_probe"] = state
        coverage["films_watched_count"] = count
        payload["coverage"] = coverage

    films_count = coverage.get("films_watched_count")
    activity_probe = coverage.get("activity_probe")
    skip_activity = (
        not activity_fallback
        or (not force and activity_probe in ("done", "skipped"))
        or coverage.get("films_probe") == "blocked"
    )
    if skip_activity:
        return payload
    if films_count is not None and films_count <= dated:
        coverage["activity_probe"] = "skipped"
        coverage["activity_added"] = sum(1 for row in payload.get("entries") or [] if row.get("logged_via") == "activity")
        payload["coverage"] = coverage
        return payload

    added_rows, state, truncated = _fetch_activity(
        str(payload.get("username") or ""),
        year,
        fetch=fetch,
        sleeper=sleeper,
        page_delay=page_delay,
    )
    if state == "blocked":
        added_rows = []  # half a feed is not a result; the next run reads it again
    added = merge_activity(list(payload.get("entries") or []), added_rows)
    if added:
        payload["entries"] = list(payload.get("entries") or []) + added
        payload["stats"] = compute_year_stats(payload["entries"])
        coverage["activity_fallback"] = True
        coverage["accuracy"] = ACTIVITY_ACCURACY
    coverage["activity_probe"] = state
    coverage["activity_truncated"] = truncated
    coverage["activity_added"] = sum(1 for row in payload.get("entries") or [] if row.get("logged_via") == "activity")
    payload["coverage"] = coverage
    return payload


def estimate_requests(
    *,
    follower_pages: int,
    diary_pages: int,
    users_to_scrape: int,
    films_probes: int,
    activity_page_cap: int,
    poster_fetches: int,
    tmdb_lookups: int,
    page_delay: float,
    user_delay: float,
    film_delay: float,
) -> dict[str, Any]:
    """Happy-path gaps. A Cloudflare challenge adds 90s and a second attempt, which is not included."""
    tmdb_seconds = (tmdb_lookups * 2) / 25
    eta = (
        follower_pages * page_delay
        + diary_pages * page_delay
        + users_to_scrape * user_delay
        + films_probes * page_delay
        + poster_fetches * film_delay
        + tmdb_seconds
    )
    return {
        "follower_pages": follower_pages,
        "diary_pages": diary_pages,
        "users_to_scrape": users_to_scrape,
        "films_probes": films_probes,
        "activity_page_cap": activity_page_cap,
        "poster_fetches": poster_fetches,
        "tmdb_lookups": tmdb_lookups,
        "tmdb_requests": tmdb_lookups * 2,
        "eta_seconds": round(eta, 1),
        "activity_eta_seconds": round(activity_page_cap * page_delay, 1),
    }


def format_eta(seconds: float) -> str:
    whole = int(round(seconds))
    hours, rem = divmod(whole, 3600)
    minutes, secs = divmod(rem, 60)
    if hours:
        return f"{hours}h {minutes}m"
    if minutes:
        return f"{minutes}m {secs}s"
    return f"{secs}s"


def poster_slugs(path: Path) -> set[str]:
    data = _load_json(path)
    return {key for key, value in data.items() if isinstance(key, str) and isinstance(value, str) and value}


def collect_films(payloads: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    films: dict[str, dict[str, Any]] = {}
    for payload in payloads:
        for entry in payload.get("entries") or []:
            slug = str(entry.get("slug") or "").lower() or (film_slug(entry.get("film_url")) or "")
            slug = slug.lower()
            if not slug or slug in films:
                continue
            year = entry.get("release_year")
            films[slug] = {
                "title": str(entry.get("title") or slug),
                "year": year if isinstance(year, int) else None,
            }
    return films


def cache_plan(slugs: list[str], meta: dict[str, Any], posters: set[str]) -> dict[str, int]:
    poster_hits = poster_fetches = meta_hits = tmdb_lookups = 0
    for slug in slugs:
        row = meta.get(slug) if isinstance(meta.get(slug), dict) else {}
        if is_letterboxd_poster_url(row.get("poster_url")) or slug in posters:
            poster_hits += 1
        else:
            poster_fetches += 1
        if row.get("tmdb_fetched"):
            meta_hits += 1
        else:
            tmdb_lookups += 1
    return {
        "unique_films": len(slugs),
        "poster_cache_hits": poster_hits,
        "poster_fetches": poster_fetches,
        "meta_cache_hits": meta_hits,
        "tmdb_lookups": tmdb_lookups,
    }


def apply_film_meta(payload: dict[str, Any], meta_by_slug: dict[str, dict[str, Any]]) -> bool:
    """Copy poster and TMDB credits onto every entry and onto top_rated."""
    changed = False

    def paint(row: dict[str, Any], slug: str) -> None:
        nonlocal changed
        meta = meta_by_slug.get(slug)
        if not meta:
            return
        meta_url = meta.get("poster_url")
        if is_letterboxd_poster_url(meta_url):
            if row.get("poster_url") != meta_url or row.get("poster_source") != "letterboxd":
                row["poster_url"] = meta_url
                row["poster_source"] = "letterboxd"
                changed = True
        elif is_letterboxd_poster_url(row.get("poster_url")):
            if row.get("poster_source") != "letterboxd":
                row["poster_source"] = "letterboxd"
                changed = True
        elif poster_source_for_url(meta_url) == "tmdb":
            if row.get("poster_url") != meta_url or row.get("poster_source") != "tmdb":
                row["poster_url"] = meta_url
                row["poster_source"] = "tmdb"
                changed = True
        for key in ("tmdb_id", "runtime", "directors", "cast", "genres"):
            if meta.get(key) is None:
                continue
            if row.get(key) != meta[key]:
                row[key] = meta[key]
                changed = True

    for entry in payload.get("entries") or []:
        if not isinstance(entry, dict):
            continue
        slug = str(entry.get("slug") or "").lower() or (film_slug(entry.get("film_url")) or "")
        if slug:
            paint(entry, slug.lower())
    stats = payload.get("stats")
    if isinstance(stats, dict):
        for row in stats.get("top_rated") or []:
            if isinstance(row, dict):
                slug = film_slug(row.get("film_url")) or ""
                if slug:
                    paint(row, slug.lower())
    return changed


def _tmdb_poster(poster_path: Any) -> Optional[str]:
    if not isinstance(poster_path, str) or not poster_path:
        return None
    if poster_path.startswith("http"):
        return poster_path
    return "https://image.tmdb.org/t/p/w342" + poster_path


def default_enrich_film(slug: str, title: str, year: Optional[int], poster_url: Optional[str]) -> dict[str, Any]:
    """One search + one details call, both disk-cached by tmdb_client. No key means try again later."""
    del poster_url
    if not os.getenv("TMDB_API_KEY", "").strip():
        return {"tmdb_fetched": False}
    from app.services.tmdb_client import fetch_comprehensive_film_details, resolve_tmdb_id

    async def _run() -> tuple[Optional[int], dict[str, Any]]:
        import aiohttp

        timeout = aiohttp.ClientTimeout(total=30)
        async with aiohttp.ClientSession(timeout=timeout) as session:
            tmdb_id = await resolve_tmdb_id(session, title, year, f"{BASE_URL}/film/{slug}/")
            details = await fetch_comprehensive_film_details(session, tmdb_id) if tmdb_id else {}
            return tmdb_id, details or {}

    try:
        tmdb_id, details = asyncio.run(_run())
    except Exception as exc:
        logger.warning("TMDB lookup failed for %s: %s", slug, exc)
        return {"tmdb_fetched": False}
    runtime = details.get("runtime")
    if isinstance(runtime, float):
        runtime = int(runtime)
    return {
        "tmdb_fetched": True,
        "tmdb_id": tmdb_id,
        "runtime": runtime if isinstance(runtime, int) else None,
        "directors": details.get("directors") or [],
        "cast": (details.get("cast") or [])[:10],
        "genres": details.get("genres") or [],
        "tmdb_poster": _tmdb_poster(details.get("poster_path")),
        "tmdb_year": details.get("release_date") or None,
    }


def enrich_films(
    films: dict[str, dict[str, Any]],
    *,
    meta: dict[str, Any],
    meta_path: Path,
    resolver: PosterResolver,
    enrich_film: Callable[[str, str, Optional[int], Optional[str]], dict[str, Any]],
    force: bool,
) -> dict[str, Any]:
    """Fetch each slug that is not already in the film-meta cache. PosterResolver skips its own disk hits."""
    counts: dict[str, Any] = {
        "poster_fetches": 0,
        "poster_cache_hits": 0,
        "tmdb_lookups": 0,
        "meta_cache_hits": 0,
        "poster_blocked": False,
    }
    blocked = False
    dirty = 0
    try:
        for slug, info in films.items():
            existing = meta.get(slug) if isinstance(meta.get(slug), dict) else {}
            poster = existing.get("poster_url") if isinstance(existing.get("poster_url"), str) else None
            # A stored Letterboxd poster is done. TMDB fallback rows are retried
            # so a film that later gains a Letterboxd poster can be upgraded.
            failed_before = int(resolver.stats.get("failed") or 0)
            checked = (
                bool(existing.get("poster_checked"))
                and not force
                and is_letterboxd_poster_url(poster)
            )
            if checked:
                counts["poster_cache_hits"] += 1
            elif not blocked:
                hits_before = int(resolver.stats.get("cache_hits") or 0)
                fetched_before = int(resolver.stats.get("fetched") or 0)
                try:
                    found = resolver.resolve(slug)
                except LetterboxdBlocked:
                    blocked = True
                    counts["poster_blocked"] = True
                    found = None
                else:
                    checked = True
                    if int(resolver.stats.get("cache_hits") or 0) > hits_before:
                        counts["poster_cache_hits"] += 1
                    elif int(resolver.stats.get("fetched") or 0) > fetched_before:
                        counts["poster_fetches"] += 1
                    poster = found if isinstance(found, str) and is_letterboxd_poster_url(found) else None
            if not force and existing.get("tmdb_fetched"):
                tmdb: dict[str, Any] = existing
                counts["meta_cache_hits"] += 1
            else:
                tmdb = enrich_film(slug, str(info.get("title") or slug), info.get("year"), poster)
                if tmdb.get("tmdb_fetched"):
                    counts["tmdb_lookups"] += 1
            merged = dict(existing)
            merged["slug"] = slug
            merged["title"] = info.get("title") or merged.get("title") or slug
            merged["year"] = info.get("year") if info.get("year") is not None else merged.get("year")
            merged["updated_at"] = _now()
            film_year = merged.get("year")
            tmdb_poster = tmdb.get("tmdb_poster") if isinstance(tmdb.get("tmdb_poster"), str) else None
            tmdb_year = tmdb.get("tmdb_year")
            year_ok = tmdb_year_matches(film_year, tmdb_year)
            denied = slug in tmdb_poster_denylist()
            # TMDB only when this run confirmed Letterboxd has no poster, the year matches,
            # and the film is not one whose TMDB poster was cleared as a different movie.
            fallback = (
                tmdb_poster
                if tmdb_poster and year_ok and checked and not denied and poster_source_for_url(tmdb_poster) == "tmdb"
                else None
            )
            if checked:
                merged["poster_checked"] = True
            # A failed film page is not proof that Letterboxd has no poster.
            if checked and not poster and int(resolver.stats.get("failed") or 0) == failed_before:
                merged["no_letterboxd_poster_at"] = merged["updated_at"]
            elif poster or not checked or int(resolver.stats.get("failed") or 0) > failed_before:
                merged.pop("no_letterboxd_poster_at", None)
            if poster and is_letterboxd_poster_url(poster):
                merged["poster_url"] = poster
                merged["poster_source"] = "letterboxd"
            elif fallback:
                merged["poster_url"] = fallback
                merged["poster_source"] = "tmdb"
            elif not checked and not denied and poster_source_for_url(existing.get("poster_url")) == "tmdb":
                # Letterboxd could not be checked this run (blocked): keep what was there.
                # Once Letterboxd is checked, an old TMDB poster is never carried forward.
                merged["poster_url"] = existing.get("poster_url")
                merged["poster_source"] = "tmdb"
            else:
                merged["poster_url"] = None
                merged["poster_source"] = None
            if tmdb.get("tmdb_fetched"):
                merged["tmdb_fetched"] = True
                merged["tmdb_id"] = tmdb.get("tmdb_id")
                merged["runtime"] = tmdb.get("runtime")
                merged["directors"] = tmdb.get("directors") or []
                merged["cast"] = tmdb.get("cast") or []
                merged["genres"] = tmdb.get("genres") or []
                if tmdb.get("tmdb_poster"):
                    merged["tmdb_poster"] = tmdb.get("tmdb_poster")
                if tmdb.get("tmdb_year"):
                    merged["tmdb_year"] = tmdb.get("tmdb_year")
            elif not existing.get("tmdb_fetched"):
                merged["tmdb_fetched"] = False
            if merged.get("poster_url"):
                merged["poster_source"] = truthful_poster_source(
                    merged["poster_url"], merged.get("poster_source")
                )
                if merged["poster_source"] == "letterboxd" and not is_letterboxd_poster_url(merged["poster_url"]):
                    merged["poster_url"] = None
                    merged["poster_source"] = None
            meta[slug] = merged
            dirty += 1
            if dirty % 25 == 0:
                _atomic_json(meta_path, meta)
    finally:
        resolver.close()
        _atomic_json(meta_path, meta)
    return counts


def _film_row(meta: dict[str, Any]) -> dict[str, Any]:
    poster = meta.get("poster_url") if isinstance(meta.get("poster_url"), str) else None
    source = truthful_poster_source(poster, meta.get("poster_source"))
    if source == "letterboxd" and not is_letterboxd_poster_url(poster):
        poster, source = None, None
    elif source not in ("letterboxd", "tmdb"):
        poster, source = None, None
    year = meta.get("year")
    return {
        "slug": meta["slug"],
        "title": meta.get("title"),
        "year": year if isinstance(year, int) else None,
        "poster_url": poster,
        "poster_source": source,
        "tmdb_id": meta.get("tmdb_id"),
        "runtime": meta.get("runtime") if isinstance(meta.get("runtime"), int) else None,
        "directors": meta.get("directors"),
        "cast": meta.get("cast"),
        "genres": meta.get("genres"),
        "updated_at": meta.get("updated_at") or _now(),
    }


def rebuild_index(year: int, preferred_seed: str) -> None:
    """Keep the existing follower order and append new stored usernames, so /u can prebuild them."""
    year_dir = store_root() / str(year)
    if not year_dir.is_dir():
        return
    on_disk = [
        path.stem.lower()
        for path in sorted(year_dir.glob("*.json"))
        if path.name not in SKIP_INDEX
    ]
    if not on_disk:
        return
    present = set(on_disk)
    index_path = year_dir / "index.json"
    existing = _load_json(index_path)
    seed = str(existing.get("seed") or "").lower()
    if seed not in present:
        seed = preferred_seed if preferred_seed in present else sorted(present)[0]
    followers: list[str] = []
    seen = {seed}
    for name in existing.get("followers") or []:
        cleaned = str(name).strip().lower()
        if cleaned in present and cleaned not in seen:
            seen.add(cleaned)
            followers.append(cleaned)
    for name in sorted(present):
        if name not in seen:
            followers.append(name)
    previous = [str(name).strip().lower() for name in (existing.get("followers") or [])]
    if existing.get("seed") == seed and previous == followers and existing.get("year") == year:
        return
    _atomic_json(index_path, {
        "seed": seed,
        "year": year,
        "synced_at": _now(),
        "reported_count": len(followers),
        "followers": followers,
        "source": "batch_year",
    })


def scrape_with_backoff(
    username: str,
    year: int,
    *,
    fetch: Fetch,
    sleeper: Sleeper,
    page_delay: float,
    deadline_seconds: float,
    retry_delay: float,
    attempts: int = PAGE_ATTEMPTS,
) -> tuple[Optional[dict[str, Any]], Optional[DiaryYearError]]:
    error: Optional[DiaryYearError] = None
    for attempt in range(attempts):
        if attempt:
            sleeper(retry_delay)
        requested: list[str] = []

        def strict_fetch(url: str, timeout: int) -> FetchedPage:
            # scrape_diary_year ends the walk on a failed page and returns what it has.
            later_page = "/page/" in url
            if requested and not later_page:
                sleeper(page_delay)
            requested.append(url)
            page = fetch(url, timeout)
            if any(k.lower() == "cf-mitigated" and v for k, v in (page.headers or {}).items()):
                raise DiaryYearError("scrape_blocked", f"Letterboxd challenged {url}.")
            kind = _classify(page)
            if kind == "other":
                raise DiaryYearError("network_error", f"Letterboxd answered HTTP {page.status_code} for {url}.")
            if later_page and kind in ("ok", "not_found", "private"):
                if kind != "ok" or not parse_diary_html(page.text)[0]:
                    raise DiaryYearError("incomplete_diary", f"Diary page {url} was expected but had no entries (HTTP {page.status_code}).")
            return page

        try:
            payload = scrape_diary_year(
                username,
                year,
                fetch=strict_fetch,
                sleeper=sleeper,
                deadline_seconds=deadline_seconds,
                allow_rss=False,
                page_delay=page_delay,
                attach_posters=False,
            )
            try:
                attach_reviews(payload, fetch=fetch, sleeper=sleeper, page_delay=page_delay)
            except Exception:
                logger.warning("reviews listing failed for %s; keeping diary only", username)
            return payload, None
        except DiaryYearError as exc:
            error = exc
            if exc.code not in RETRYABLE:
                break
    return None, error


def _writes_json(store: str) -> bool:
    return store in ("json", "both")


def _writes_db(store: str) -> bool:
    return store in ("supabase", "both")


def _save_diary(payload: dict[str, Any], store: str, *, scraped: bool = False) -> None:
    """generated_at is when the diary was scraped. Repainting posters keeps it."""
    username, year = str(payload["username"]).strip().lower(), int(payload["year"])
    stamp = _now() if scraped or not payload.get("generated_at") else payload["generated_at"]
    payload["generated_at"] = stamp
    if _writes_json(store):
        path = write_stored_year(payload)
        if not scraped:
            _atomic_json(path, {**payload, "username": username, "stored": True})
        return
    _atomic_json(work_payload_path(username, year), payload)


class _BatchPosters:
    """Poster lookups for one run: each slug once, and none from Letterboxd after a block."""

    def __init__(self, resolver: PosterResolver):
        self.resolver = resolver
        self.stats = resolver.stats
        self.seen: dict[str, Optional[str]] = {}
        self.blocked = False
        self.failures = 0
        self.unresolved: set[str] = set()

    def resolve(self, slug: str) -> Optional[str]:
        if slug in self.seen:
            return self.seen[slug]
        if self.blocked:
            cached = (getattr(self.resolver, "cache", None) or {}).get(slug)
            if cached:
                return cached
            self.unresolved.add(slug)
            raise LetterboxdBlocked("Letterboxd requests stopped for this run")
        failed_before = int(self.stats.get("failed") or 0)
        hits_before = int(self.stats.get("cache_hits") or 0)
        try:
            found = self.resolver.resolve(slug)
        except LetterboxdBlocked:
            self.blocked = True
            self.unresolved.add(slug)
            raise
        if int(self.stats.get("failed") or 0) > failed_before:
            self.unresolved.add(slug)
            self.failures += 1
            if self.failures >= MAX_CONSECUTIVE_BLOCKS:
                self.blocked = True
                raise LetterboxdBlocked(f"{self.failures} film pages failed in a row")
            return found
        if int(self.stats.get("cache_hits") or 0) == hits_before:
            self.failures = 0
        self.seen[slug] = found
        return found

    def close(self) -> None:
        self.resolver.close()


def _poster_rows(payload: Any) -> list[tuple[str, dict[str, Any]]]:
    if not isinstance(payload, dict):
        return []
    stats = payload.get("stats") if isinstance(payload.get("stats"), dict) else {}
    found = []
    for row in [*(payload.get("entries") or []), *(stats.get("top_rated") or [])]:
        if isinstance(row, dict):
            slug = (str(row.get("slug") or "") or (film_slug(row.get("film_url")) or "")).lower()
            if slug:
                found.append((slug, row))
    return found


def keep_letterboxd_posters(payload: dict[str, Any], previous: Any, catalog: dict[str, dict[str, Any]]) -> bool:
    """Give every row the Letterboxd poster already known from films or the stored wrap."""
    known = {slug: row["poster_url"] for slug, row in _poster_rows(previous) if is_letterboxd_poster_url(row.get("poster_url"))}
    changed = False
    for slug, row in _poster_rows(payload):
        if is_letterboxd_poster_url(row.get("poster_url")):
            continue
        url = (catalog.get(slug) or {}).get("poster_url")
        url = url if is_letterboxd_poster_url(url) else known.get(slug)
        if url:
            row["poster_url"], row["poster_source"] = url, "letterboxd"
            changed = True
    return changed


def _same_job(
    checkpoint: dict[str, Any],
    *,
    year: int,
    seeds: list[str],
    include_waitlist: bool,
    users: Optional[list[str]] = None,
) -> bool:
    return (
        checkpoint.get("year") == year
        and list(checkpoint.get("seeds") or []) == seeds
        and bool(checkpoint.get("include_waitlist")) == bool(include_waitlist)
        and sorted(checkpoint.get("users") or []) == sorted(users or [])
    )


def _format_summary(rows: list[dict[str, Any]]) -> str:
    ordered = sorted(rows, key=lambda row: (STATUS_ORDER.index(row["status"]) if row["status"] in STATUS_ORDER else 99, row["username"]))
    lines = [f"{'username':<32} {'status':<20} {'entries':>7}  reason"]
    for row in ordered:
        reason = " ".join(str(row.get("reason") or "").split())
        lines.append(f"{row['username']:<32} {row['status']:<20} {int(row.get('entry_count') or 0):>7}  {reason}")
    counts: dict[str, int] = {}
    for row in rows:
        counts[row["status"]] = counts.get(row["status"], 0) + 1
    lines.append("")
    lines.append("counts: " + (", ".join(f"{key}={counts[key]}" for key in STATUS_ORDER if key in counts) or "none"))
    buckets = {name: 0 for name in ("success", "failed", "private", "empty", "needs_rescrape")}
    for row in rows:
        bucket = attempt_bucket(str(row.get("status") or ""), int(row.get("entry_count") or 0))
        buckets[bucket] = buckets.get(bucket, 0) + 1
    lines.append(
        "attempt: " + ", ".join(f"{name}={buckets[name]}" for name in ("success", "failed", "private", "empty", "needs_rescrape"))
    )
    return "\n".join(lines)


def _format_posters(film_map: dict[str, Any], meta: dict[str, Any], enrich_stats: dict[str, Any]) -> str:
    """One line on where this run's posters came from, loud when Letterboxd blocked us (#241)."""
    counts = {"letterboxd": 0, "tmdb": 0, "none": 0}
    for slug in film_map:
        film = meta.get(slug) if isinstance(meta.get(slug), dict) else {}
        source = film.get("poster_source") if film.get("poster_url") else None
        counts[source if source in ("letterboxd", "tmdb") else "none"] += 1
    line = f"posters: letterboxd={counts['letterboxd']}, tmdb={counts['tmdb']}, none={counts['none']}"
    if enrich_stats.get("poster_blocked"):
        line += (
            "\nWARNING: Letterboxd blocked or kept failing the poster fetch, so remaining films"
            " have no new Letterboxd poster. Wait, then rerun the same command from a home connection."
        )
    return line


def _format_dry_run(info: dict[str, Any]) -> str:
    est = info["estimate"]
    lines = [
        f"targets {info['target_count']} = seeds {info['seeds']} + waitlist {info['waitlist']} + listed users {info.get('listed_users', 0)} + follower names {info['follower_names']}, deduped",
        *([f"already saved, left untouched {info['already_saved']}"] if info.get("already_saved") is not None else []),
        f"fresh skip {info['fresh_skip']}",
        f"checkpoint skip {info['checkpoint_skip']}",
        f"to scrape {est['users_to_scrape']}",
        f"follower pages {est['follower_pages']} (this dry-run already read them; the real run reads them again)",
        f"diary pages {est['diary_pages']} (a user with no stored file is counted as {ASSUMED_DIARY_PAGES} pages)",
        f"films probes {est['films_probes']} (stored diaries with 0–4 entries and no saved profile count; a new short diary adds one more after the scrape)",
        f"unique films in stored diaries {info['unique_films']} (unscraped users add more; poster ETA is a lower bound)",
        f"poster cache hits {info['poster_cache_hits']}",
        f"poster fetches {est['poster_fetches']}",
        f"film meta cache hits {info['meta_cache_hits']}",
        f"tmdb lookups {est['tmdb_lookups']} ({est['tmdb_requests']} requests, search + details, disk-cached, 25 req/s)",
        f"eta {format_eta(est['eta_seconds'])} of polite gaps ({est['eta_seconds']}s)",
        "A Cloudflare challenge or rate limit adds one 90s wait and a second attempt. That is not in the ETA.",
    ]
    for err in info.get("follower_errors") or []:
        lines.append(f"FOLLOWERS FAILED for {err['seed']}: {err['code']} - {err['message']} (its followers are not in the targets)")
    if est["activity_page_cap"]:
        lines.append(
            f"activity fallback upper bound {est['activity_page_cap']} pages "
            f"({format_eta(est['activity_eta_seconds'])}), only with --activity-fallback"
        )
    else:
        lines.append("activity fallback off (pass --activity-fallback for short diaries such as watchthemengo)")
    lines.append(
        "requests: 1 per followers page, 1 per diary page, 1 profile page per stored 0–4 entry diary that lacks a count, "
        "1 film page per uncached slug, 2 TMDB calls per slug that is not in film_meta.json"
    )
    return "\n".join(lines)


async def _load_waitlist_async() -> list[str]:
    from app import supabase_ops
    from app.config import settings

    if not settings.supabase_enabled:
        raise DiaryYearError(
            "supabase_unconfigured",
            "Set SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_OPS_EMAIL, and SUPABASE_OPS_PASSWORD to read year_requests.",
        )
    total = await supabase_ops.count("year_requests")
    if total is None:
        raise DiaryYearError("supabase_unconfigured", "Could not count year_requests.")
    names: list[str] = []
    offset = 0
    page_size = 1000
    while True:
        page = await supabase_ops.select("year_requests", {
            "select": "username,status",
            "order": "id.asc",
            "limit": str(page_size),
            "offset": str(offset),
        })
        if offset == 0 and not page and total > 0:
            raise DiaryYearError("supabase_unconfigured", f"year_requests count was {total} but no rows came back.")
        for row in page:
            if row.get("status") == "removed":
                continue
            names.append(str(row.get("username") or ""))
        if len(page) < page_size:
            return names
        offset += page_size


def default_load_waitlist() -> list[str]:
    return asyncio.run(_load_waitlist_async())


def group_rows_by_keys(rows: list[dict[str, Any]]) -> list[list[dict[str, Any]]]:
    """Split rows into batches that each share one key set.

    PostgREST rejects a bulk upsert whose objects have different keys
    (PGRST102 "All object keys must match"). Padding the missing keys with
    null would make merge-duplicates overwrite stored non-null values, so
    rows that lack a key are sent as their own batch instead.
    """
    groups: dict[frozenset[str], list[dict[str, Any]]] = {}
    for row in rows:
        groups.setdefault(frozenset(row.keys()), []).append(row)
    return list(groups.values())


def default_upsert(table: str, rows: list[dict[str, Any]], on_conflict: str) -> bool:
    if not rows:
        return True

    async def _go() -> None:
        from app import supabase_ops
        from app.config import settings

        async with await supabase_ops._client() as client:
            for batch in group_rows_by_keys(rows):
                response = await client.post(
                    f"{settings.supabase_url}/rest/v1/{table}",
                    headers={"Prefer": "resolution=merge-duplicates,return=minimal"},
                    params={"on_conflict": on_conflict},
                    json=batch,
                )
                response.raise_for_status()

    try:
        asyncio.run(_go())
    except Exception as exc:
        logger.warning("Upsert into %s failed: %s", table, exc)
        return False
    return True


def _needs_network(existing: Optional[dict[str, Any]], *, force: bool, fresh: bool, activity_fallback: bool) -> bool:
    if force or not fresh or existing is None:
        return True
    if _dated_count(existing) > TINY_MAX:
        return False
    coverage = existing.get("coverage") or {}
    if coverage.get("films_probe") != "done":
        return True
    if not activity_fallback:
        return False
    return coverage.get("activity_probe") not in ("done", "skipped")


def run_batch(
    *,
    seeds: list[str],
    year: int,
    include_waitlist: bool = False,
    force: bool = False,
    missing_only: bool = False,
    dry_run: bool = False,
    activity_fallback: bool = False,
    store: str = "both",
    fresh_days: int = FRESH_DAYS,
    fetch: Optional[Fetch] = None,
    sleeper: Sleeper = __import__("time").sleep,
    page_delay: float = BATCH_PAGE_DELAY_SECONDS,
    user_delay: float = BATCH_USER_DELAY_SECONDS,
    film_delay: float = FILM_DELAY_SECONDS,
    retry_delay: float = PAGE_RETRY_DELAY_SECONDS,
    deadline_seconds: Optional[float] = None,
    users: Optional[list[str]] = None,
    load_waitlist: Optional[Callable[[], list[str]]] = None,
    read_followers_fn: Optional[Callable[..., dict[str, Any]]] = None,
    upsert_rows: Optional[Callable[[str, list[dict[str, Any]], str], bool]] = None,
    load_wraps: Optional[Callable[[int], Optional[dict[str, dict[str, Any]]]]] = None,
    enrich_film: Optional[Callable[[str, str, Optional[int], Optional[str]], dict[str, Any]]] = None,
    resolver: Optional[PosterResolver] = None,
    checkpoint: Optional[Path] = None,
    report: Optional[Path] = None,
    film_meta: Optional[Path] = None,
    poster_cache: Optional[Path] = None,
    now: Optional[datetime] = None,
) -> dict[str, Any]:
    if store not in ("json", "supabase", "both"):
        raise DiaryYearError("bad_store", "Store must be json, supabase, or both.")
    if missing_only and (force or not _writes_db(store)):
        raise DiaryYearError("bad_flags", "--missing-only needs --store both or supabase and cannot be combined with --force.")
    fetch = fetch or chrome131_fetch
    if deadline_seconds is None:
        # Long enough for the longest diary at this pace.
        deadline_seconds = MAX_PAGES * (page_delay + PAGE_TIMEOUT_SECONDS)
    reader = read_followers_fn or read_followers
    enrich = enrich_film or default_enrich_film
    clock = now or datetime.now(timezone.utc)
    cleaned_seeds: list[str] = []
    for seed in seeds:
        name = clean_username(seed)
        if name and name not in cleaned_seeds:
            cleaned_seeds.append(name)
    listed: list[str] = []
    for value in users or []:
        name = clean_username(value)
        if name and name not in listed:
            listed.append(name)
    if not cleaned_seeds and not include_waitlist and not listed:
        raise DiaryYearError("no_targets", "Pass --seeds, --users, --users-file, or --include-waitlist.")

    waitlist: list[str] = []
    if include_waitlist:
        waitlist = (load_waitlist or default_load_waitlist)()

    cp_file = checkpoint or checkpoint_path(year)
    saved = {} if force else load_checkpoint(cp_file)
    resume = (not force) and _same_job(saved, year=year, seeds=cleaned_seeds, include_waitlist=include_waitlist, users=listed)
    state: dict[str, Any] = {
        "version": CHECKPOINT_VERSION,
        "year": year,
        "seeds": cleaned_seeds,
        "include_waitlist": include_waitlist,
        "users": listed,
        "followers": dict(saved.get("followers") or {}) if resume else {},
        "done": dict(saved.get("done") or {}) if resume else {},
    }

    follower_pages = 0
    follower_errors: list[dict[str, Any]] = []
    followers_by_seed: dict[str, list[str]] = {}
    for index, seed in enumerate(cleaned_seeds):
        cached = state["followers"].get(seed) if resume else None
        if isinstance(cached, dict) and isinstance(cached.get("usernames"), list):
            followers_by_seed[seed] = [str(name) for name in cached["usernames"]]
            follower_pages += int(cached.get("pages") or 0)
            continue
        if index and not dry_run:
            sleeper(user_delay)
        try:
            listing = reader(seed, fetch=fetch, sleeper=sleeper, page_delay=page_delay, retry_delay=retry_delay)
        except DiaryYearError as exc:
            follower_errors.append({"seed": seed, "code": exc.code, "message": exc.message})
            print(f"FOLLOWERS FAILED for {seed}: {exc.code} - {exc.message}", flush=True)
            followers_by_seed[seed] = []  # not checkpointed, so the next run reads it again
            if exc.code in RETRYABLE and not dry_run:
                raise DiaryYearError(exc.code, f"Stopped before scraping: followers of {seed} could not be read. {exc.message}")
            continue
        names = [str(name) for name in (listing.get("followers") or [])]
        pages = listing.get("pages") or []
        followers_by_seed[seed] = names
        follower_pages += len(pages)
        state["followers"][seed] = {
            "usernames": names,
            "pages": len(pages),
            "reported_count": listing.get("reported_count"),
        }
        if not dry_run:
            _atomic_json(cp_file, state)

    targets = build_targets(cleaned_seeds, waitlist, followers_by_seed, listed)
    if not targets:
        raise DiaryYearError("no_targets", "No usernames left after cleaning the seeds and the waitlist.")

    previous_wraps: Optional[dict[str, dict[str, Any]]] = None
    already_saved: Optional[int] = None
    retry_saved: set[str] = set()
    if missing_only:
        previous_wraps = (load_wraps or load_wraps_sync)(year)
        if previous_wraps is None:
            raise DiaryYearError("supabase_unreadable", "Could not read year_wrapped, so nothing was scraped or written.")
        pending = [name for name in targets if name not in previous_wraps or previous_wraps[name].get("status") in RETRY_STATUSES]
        already_saved = len(targets) - len(pending)
        retry_saved = {name for name in pending if name in previous_wraps}
        targets = pending

    def _fresh(name: str) -> bool:
        # A stored row that needs a rescrape is never answered with the old local copy.
        return (not force) and name not in retry_saved and is_fresh(existing_by_user[name], now=clock, fresh_days=fresh_days)

    follower_name_count = sum(len(names) for names in followers_by_seed.values())
    meta_path = film_meta or default_film_meta_path()
    poster_path = poster_cache or default_poster_cache_path()
    meta = _load_json(meta_path)
    posters = poster_slugs(poster_path)

    existing_by_user = {name: load_existing(name, year) for name in targets}
    fresh_skip = []
    checkpoint_skip = []
    to_scrape = []
    films_probes = 0
    activity_cap = 0
    for name in targets:
        existing = existing_by_user[name]
        fresh = _fresh(name)
        done = state["done"].get(name) if resume else None
        skipped_checkpoint = (not force) and isinstance(done, dict) and done.get("status") == "private_or_missing" and _stamp_fresh(done.get("finished_at"), now=clock, fresh_days=fresh_days)
        if skipped_checkpoint and not fresh:
            checkpoint_skip.append(name)
            continue
        if fresh:
            fresh_skip.append(name)
            coverage = (existing or {}).get("coverage") or {}
            dated = _dated_count(existing or {})
            if dated <= TINY_MAX and coverage.get("films_probe") != "done":
                films_probes += 1
            if (
                activity_fallback
                and dated <= TINY_MAX
                and coverage.get("activity_probe") not in ("done", "skipped")
                and (coverage.get("films_watched_count") is None or int(coverage.get("films_watched_count") or 0) > dated)
            ):
                activity_cap += ACTIVITY_PAGE_CAP
            continue
        to_scrape.append(name)

    stored_payloads = [existing_by_user[name] for name in targets if existing_by_user[name]]
    plan = cache_plan(sorted(collect_films(stored_payloads)), meta, posters)
    diary_pages = 0
    for name in to_scrape:
        stored = existing_by_user[name]
        pages = None if not stored else stored.get("page_count")
        diary_pages += pages if isinstance(pages, int) and pages > 0 else ASSUMED_DIARY_PAGES
    estimate = estimate_requests(
        follower_pages=follower_pages,
        diary_pages=diary_pages,
        users_to_scrape=len(to_scrape),
        films_probes=films_probes,
        activity_page_cap=activity_cap,
        poster_fetches=plan["poster_fetches"],
        tmdb_lookups=plan["tmdb_lookups"],
        page_delay=page_delay,
        user_delay=user_delay,
        film_delay=film_delay,
    )
    dry = {
        "target_count": len(targets),
        "seeds": len(cleaned_seeds),
        "waitlist": len([clean_username(name) for name in waitlist if clean_username(name)]),
        "follower_names": follower_name_count,
        "listed_users": len(listed),
        "already_saved": already_saved,
        "fresh_skip": len(fresh_skip),
        "checkpoint_skip": len(checkpoint_skip),
        "unique_films": plan["unique_films"],
        "poster_cache_hits": plan["poster_cache_hits"],
        "meta_cache_hits": plan["meta_cache_hits"],
        "estimate": estimate,
        "targets": targets,
        "follower_errors": follower_errors,
    }
    if dry_run:
        print(_format_dry_run(dry))
        return {"dry_run": True, **dry}

    if _writes_db(store) and upsert_rows is None:
        from app.config import settings
        if not settings.supabase_enabled:
            raise DiaryYearError(
                "supabase_unconfigured",
                "Supabase ops credentials are not set. Pass --store json to keep the static files only.",
            )
    writer = upsert_rows or default_upsert
    rows: list[dict[str, Any]] = []
    payloads: dict[str, dict[str, Any]] = {}
    gap = False
    if resolver is None:
        resolver = PosterResolver(fetch=fetch, delay=film_delay, sleeper=sleeper, cache_path=poster_path)
    poster_lookup = _BatchPosters(resolver)
    film_map: dict[str, dict[str, Any]] = {}
    enrich_stats: dict[str, Any] = {
        "poster_fetches": 0, "poster_cache_hits": 0, "tmdb_lookups": 0, "meta_cache_hits": 0, "poster_blocked": False,
    }
    supabase_errors: list[dict[str, Any]] = []
    films_upserted = 0
    wraps_upserted = 0
    if _writes_db(store) and not missing_only:
        previous_wraps = (load_wraps or load_wraps_sync)(year)
        if previous_wraps is None:
            raise DiaryYearError("supabase_unreadable", "Could not read year_wrapped, so nothing was scraped or written.")
    catalog: dict[str, dict[str, Any]] = {}
    held_back: list[str] = []
    saved_upto = 0

    def save_progress() -> None:
        """Enrich, paint, and upsert the users finished since the last save."""
        nonlocal saved_upto, films_upserted, wraps_upserted
        chunk_rows = rows[saved_upto:]
        saved_upto = len(rows)
        if not chunk_rows:
            return
        chunk = {row["username"]: payloads[row["username"]] for row in chunk_rows if row["username"] in payloads}
        new_films = {slug: info for slug, info in collect_films(list(chunk.values())).items() if slug not in film_map}
        film_map.update(new_films)
        cache = getattr(resolver, "cache", None) or {}
        ordered = dict(sorted(new_films.items(), key=lambda item: item[0] not in cache))
        stats = enrich_films(
            ordered,
            meta=meta,
            meta_path=meta_path,
            resolver=poster_lookup,
            enrich_film=enrich,
            force=force,
        )
        for key, value in stats.items():
            enrich_stats[key] = (enrich_stats[key] or value) if key == "poster_blocked" else enrich_stats[key] + value
        if poster_lookup.blocked:
            for slug in new_films:
                if slug not in poster_lookup.seen and not is_letterboxd_poster_url((meta.get(slug) or {}).get("poster_url")):
                    poster_lookup.unresolved.add(slug)
        for payload in chunk.values():
            if (payload.get("coverage") or {}).get("partial"):
                continue
            if apply_film_meta(payload, meta):
                _save_diary(payload, store)
        if not _writes_db(store):
            return

        film_rows = [_film_row(meta[slug]) for slug in new_films if isinstance(meta.get(slug), dict)]
        wanted = [row["slug"] for row in film_rows if row.get("slug")]
        wanted += [slug for slug in collect_films(list(chunk.values())) if slug not in catalog and slug not in new_films]
        existing_films = load_films_sync(wanted) if wanted else {}
        if existing_films is None:
            # Without films we cannot tell which posters are already stored.
            supabase_errors.append({"table": "films", "count": len(film_rows), "skipped": "films_unreadable"})
            held_back.extend(row["username"] for row in chunk_rows)
            return
        safe_films = [merge_film(existing_films.get(film["slug"]), film) for film in film_rows]
        catalog.update(existing_films)
        catalog.update({film["slug"]: film for film in safe_films})
        for start in range(0, len(safe_films), 100):
            part = safe_films[start:start + 100]
            if writer("films", part, "slug"):
                films_upserted += len(part)
            else:
                supabase_errors.append({"table": "films", "count": len(part)})
        for row in chunk_rows:
            username = row["username"]
            body = payloads.get(username)
            detail = str(row.get("status") or "failed")
            previous = (previous_wraps or {}).get(username)
            if isinstance(body, dict) and (body.get("coverage") or {}).get("partial"):
                detail = "partial"
            elif isinstance(body, dict):
                if keep_letterboxd_posters(body, (previous or {}).get("payload"), catalog):
                    _save_diary(body, store)
                unfinished = [
                    slug for slug, entry in _poster_rows(body)
                    if slug in poster_lookup.unresolved
                    and not is_letterboxd_poster_url(entry.get("poster_url"))
                    and not (catalog.get(slug) or {}).get("poster_url")
                ]
                if unfinished:
                    held_back.append(username)
                    row["held_back"] = True
                    continue
            attempt = {
                "username": username,
                "year": year,
                "detail_status": detail,
                "payload": body,
                "stats": body.get("stats") if isinstance(body, dict) else None,
                "entry_count": int(row.get("entry_count") or 0),
                "reason": row.get("reason"),
                "source": row.get("source"),
                "last_error": None if payload_is_good(body, detail) else (row.get("reason") or detail),
            }
            record = apply_wrap_result(previous, attempt)
            record["generated_at"] = _now()
            if writer("year_wrapped", [record], "username,year"):
                wraps_upserted += 1
            else:
                supabase_errors.append({"table": "year_wrapped", "username": username})

    # Users that failed last time go last, oldest failure first, so a rerun is not stuck behind them.
    failed_before = {
        name: str(done.get("attempted_at") or done.get("finished_at") or "")
        for name, done in state["done"].items()
        if isinstance(done, dict) and (done.get("status") in ("scrape_blocked", "partial") or done.get("probe_failed"))
    }
    targets = sorted(targets, key=lambda name: (name in failed_before, failed_before.get(name, "")))
    failures = 0
    reached = False  # Letterboxd answered normally at least once in this run
    stopped: Optional[str] = None
    not_attempted: list[str] = []

    def _count_failure(name: str) -> int:
        # A user that also failed last time, after others worked now, points at that account.
        return failures if name in failed_before and reached else failures + 1

    for position, username in enumerate(targets):
        if failures >= MAX_FAILURES_IN_A_ROW:
            stopped = f"{failures} users in a row were blocked or failed"
            not_attempted = targets[position:]
            poster_lookup.blocked = True
            print(f"STOPPED: {stopped}. Saving finished users; {len(not_attempted)} not attempted.", flush=True)
            break
        if len(rows) - saved_upto >= SAVE_EVERY:
            save_progress()
        existing = existing_by_user[username]
        existing = existing_by_user[username]
        fresh = _fresh(username)
        done = state["done"].get(username) if resume else None
        if (
            not fresh
            and not force
            and isinstance(done, dict)
            and done.get("status") == "private_or_missing"
            and _stamp_fresh(done.get("finished_at"), now=clock, fresh_days=fresh_days)
        ):
            rows.append({
                "username": username,
                "status": done.get("status"),
                "reason": done.get("reason") or "checkpoint",
                "entry_count": int(done.get("entry_count") or 0),
                "source": done.get("source"),
                "skipped": "checkpoint",
            })
            continue

        touch = _needs_network(existing, force=force, fresh=fresh, activity_fallback=activity_fallback)
        if touch and gap:
            sleeper(user_delay)
        if touch:
            gap = True

        scraped_now = False
        payload: Optional[dict[str, Any]] = existing if fresh else None
        error: Optional[DiaryYearError] = None
        if not fresh:
            payload, error = scrape_with_backoff(
                username,
                year,
                fetch=fetch,
                sleeper=sleeper,
                page_delay=page_delay,
                deadline_seconds=deadline_seconds,
                retry_delay=retry_delay,
            )
            scraped_now = error is None and payload is not None and not (payload.get("coverage") or {}).get("partial")

        if error is not None or payload is None:
            classified = classify_account(
                year=year,
                error_code=error.code if error is not None else "scrape_failed",
                error_message=error.message if error is not None else "Diary scrape produced no result.",
            )
            row = {
                "username": username,
                "status": classified["status"],
                "reason": classified["reason"],
                "entry_count": 0,
                "source": None,
                "kept_previous": existing is not None,
            }
            rows.append(row)
            if error is not None and error.code in RETRYABLE:
                failures = _count_failure(username)
            else:
                failures, reached = 0, True
            state["done"][username] = {**row, "error_code": error.code if error is not None else "scrape_failed", "attempted_at": _now()}
            if classified["status"] == "private_or_missing":
                state["done"][username]["finished_at"] = _now()
            _atomic_json(cp_file, state)
            kept = " (previous diary kept)" if existing is not None else ""
            print(f"[{position + 1}/{len(targets)}] {username} {classified['status']}: {classified['reason']}{kept}", flush=True)
            continue

        partial = bool((payload.get("coverage") or {}).get("partial"))
        probe_failed = False
        if not partial:
            before_body = (
                copy.deepcopy(payload.get("entries")),
                copy.deepcopy(payload.get("coverage")),
                copy.deepcopy(payload.get("stats")),
            )
            if touch:
                payload = widen_small_diary(
                    payload,
                    year=year,
                    fetch=fetch,
                    sleeper=sleeper,
                    page_delay=page_delay,
                    activity_fallback=activity_fallback,
                    force=force,
                )
                probes = payload.get("coverage") or {}
                if probes.get("films_probe") == "blocked" or (activity_fallback and probes.get("activity_probe") == "blocked"):
                    probe_failed = True
                    failures = _count_failure(username)
                    print(f"WARNING: {username}: profile or activity request failed; the next run retries it.", flush=True)
                else:
                    failures, reached = 0, True
            signals = _signals(payload)
            classified = classify_account(year=year, **signals)
            payload["account_status"] = classified["status"]
            payload["account_reason"] = classified["reason"]
            after_body = (payload.get("entries"), payload.get("coverage"), payload.get("stats"))
            if scraped_now or before_body != after_body or (_writes_json(store) and not stored_year_path(username, year).is_file()):
                _save_diary(payload, store, scraped=scraped_now)
            payloads[username] = payload
        else:
            failures = 0
            signals = _signals(payload)
            classified = classify_account(year=year, partial=True, error_message="The diary hit the page cap and was not stored.")
            payloads[username] = payload

        source = "diary_html+activity" if (payload.get("coverage") or {}).get("activity_fallback") else payload.get("source")
        row = {
            "username": username,
            "status": classified["status"],
            "reason": classified["reason"],
            "entry_count": 0 if partial else int(signals["entry_count"]),
            "source": source,
            "diary_dated": signals["diary_dated"],
            "films_watched": signals["films_count"],
            "reviews_known": signals["reviews_known"],
        }
        rows.append(row)
        state["done"][username] = {
            **{k: row[k] for k in ("username", "status", "reason", "entry_count", "source")},
            ("attempted_at" if partial else "finished_at"): _now(),
            **({"probe_failed": True} if probe_failed else {}),
        }
        _atomic_json(cp_file, state)
        print(f"[{position + 1}/{len(targets)}] {username} {classified['status']} entries={row['entry_count']}", flush=True)

    if not stopped and failures >= MAX_FAILURES_IN_A_ROW:
        stopped = f"{failures} users in a row were blocked or failed"
        poster_lookup.blocked = True
    save_progress()
    poster_lookup.close()
    enrich_stats["poster_blocked"] = bool(enrich_stats["poster_blocked"] or poster_lookup.blocked)

    if _writes_json(store) and cleaned_seeds:
        rebuild_index(year, cleaned_seeds[0])

    report_file = report or report_path(year)
    failed_rows = [row for row in rows if row["status"] in ("scrape_blocked", "partial")]
    lines = [_format_summary(rows), _format_posters(film_map, meta, enrich_stats)]
    if _writes_db(store):
        lines.append(f"supabase: wraps saved={wraps_upserted}, films saved={films_upserted}, errors={len(supabase_errors)}")
        for err in supabase_errors[:10]:
            lines.append(f"  SUPABASE ERROR {json.dumps(err)}")
    for err in follower_errors:
        lines.append(f"FOLLOWERS FAILED for {err['seed']}: {err['code']} - {err['message']}")
    if failed_rows:
        lines.append(f"FAILED ({len(failed_rows)}), retried on the next run: " + ", ".join(row["username"] for row in failed_rows))
    if already_saved is not None:
        lines.append(f"already saved, left untouched: {already_saved}")
    if held_back:
        lines.append(f"HELD BACK ({len(held_back)}), posters unfinished so not written to Supabase. Rerun the same command: " + ", ".join(held_back))
    if stopped:
        lines.append(f"STOPPED EARLY: {stopped}. {len(not_attempted)} user(s) not attempted. Wait before rerunning the same command.")
    lines.append(f"report: {report_file}")
    summary = "\n".join(lines)
    print("\n" + summary, flush=True)
    report_body = {
        "year": year,
        "seeds": cleaned_seeds,
        "include_waitlist": include_waitlist,
        "store": store,
        "activity_fallback": activity_fallback,
        "finished_at": _now(),
        "targets": targets,
        "follower_errors": follower_errors,
        "stopped": stopped,
        "not_attempted": not_attempted,
        "held_back": held_back,
        "failed": [row["username"] for row in failed_rows],
        "rows": rows,
        "enrich": enrich_stats,
        "films_upserted": films_upserted,
        "wraps_upserted": wraps_upserted,
        "supabase_errors": supabase_errors,
        "accuracy": ACTIVITY_ACCURACY,
    }
    _atomic_json(report_file, report_body)
    return {
        "dry_run": False,
        "targets": targets,
        "rows": rows,
        "summary": summary,
        "supabase_errors": supabase_errors,
        "report": str(report_file),
        "enrich": enrich_stats,
        "stopped": stopped,
        "not_attempted": not_attempted,
        "held_back": held_back,
        "follower_errors": follower_errors,
    }


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Batch full-year diaries for seeds, their followers, listed users, and the waitlist.")
    parser.add_argument("--seeds", default="", help="Comma-separated Letterboxd usernames. Followers of each seed are included.")
    parser.add_argument("--users", default="", help="Comma-separated usernames to fetch as they are, without their followers.")
    parser.add_argument("--users-file", default=None, help="Text or CSV file, one username per line (first column), fetched without followers.")
    parser.add_argument("--include-waitlist", action="store_true", help="Add usernames from year_requests (ops credentials).")
    parser.add_argument("--year", type=int, default=2026)
    parser.add_argument("--force", action="store_true", help="Re-scrape even if a stored diary is still fresh.")
    parser.add_argument("--missing-only", action="store_true", help="Catch-up: only users with no year_wrapped row or a failed/needs_rescrape one.")
    parser.add_argument("--dry-run", action="store_true", help="Print target counts, cache hits, and an ETA. Writes nothing.")
    parser.add_argument("--activity-fallback", action="store_true", help="For 0–4 dated entries, add films the activity feed logged in that year.")
    parser.add_argument("--store", choices=("json", "supabase", "both"), default="both")
    parser.add_argument("--fresh-days", type=int, default=FRESH_DAYS)
    parser.add_argument("--user-delay", type=float, default=BATCH_USER_DELAY_SECONDS)
    parser.add_argument("--page-delay", type=float, default=BATCH_PAGE_DELAY_SECONDS)
    parser.add_argument("--film-delay", type=float, default=FILM_DELAY_SECONDS)
    args = parser.parse_args(argv)
    if os.getenv("RENDER", "").lower() == "true":
        parser.error("batch_year runs on the home laptop only")
    for flag, value, floor in (
        ("--page-delay", args.page_delay, BATCH_PAGE_DELAY_SECONDS),
        ("--user-delay", args.user_delay, BATCH_USER_DELAY_SECONDS),
        ("--film-delay", args.film_delay, FILM_DELAY_SECONDS),
    ):
        if not value >= floor:
            parser.error(f"{flag} must be at least {floor:g} seconds")
    users = [part.strip() for part in args.users.split(",") if part.strip()]
    if args.users_file:
        try:
            users.extend(read_users_file(Path(args.users_file)))
        except OSError as exc:
            print(json.dumps({"ok": False, "code": "users_file", "message": str(exc)}, ensure_ascii=False, indent=2))
            return 2
    with exclusive_batch_lock(args.year) as held:
        if not held:
            print(json.dumps({
                "ok": False,
                "code": "batch_running",
                "message": "Another batch_year run or waitlist tick holds the lock. Wait, or stop the timer first.",
            }, ensure_ascii=False, indent=2))
            return 2
        try:
            result = run_batch(
                seeds=[part.strip() for part in args.seeds.split(",") if part.strip()],
                users=users,
                year=args.year,
                include_waitlist=args.include_waitlist,
                force=args.force,
                missing_only=args.missing_only,
                dry_run=args.dry_run,
                activity_fallback=args.activity_fallback,
                store=args.store,
                fresh_days=args.fresh_days,
                page_delay=args.page_delay,
                user_delay=args.user_delay,
                film_delay=args.film_delay,
            )
            if not result.get("dry_run"):
                from app.services.verify_posters import check_after_batch

                if not check_after_batch(result, year=args.year, store=args.store):
                    return 1
        except DiaryYearError as exc:
            print(json.dumps({"ok": False, "code": exc.code, "message": exc.message}, ensure_ascii=False, indent=2))
            return 2
        if result.get("dry_run"):
            return 0
        bad = (
            any(row["status"] in ("scrape_blocked", "partial") for row in result["rows"])
            or bool(result.get("supabase_errors"))
            or bool(result.get("stopped"))
            or bool(result.get("held_back"))
            or bool(result.get("follower_errors"))
            or bool((result.get("enrich") or {}).get("poster_blocked"))
        )
        return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
