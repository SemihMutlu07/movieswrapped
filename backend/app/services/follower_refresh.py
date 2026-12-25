"""Refresh stored 2026 diaries for one member and the people who follow them.

Letterboxd does not notify this app when someone new follows the seed account.
Run the module again on a residential machine. Each run re-reads the followers
list, scrapes every current follower plus the seed, and overwrites that user's
file. People who unfollow are left on disk so a username already prepared still
resolves. A diary page that comes back as a Cloudflare challenge is recorded
and does not replace a file that was written earlier.

    cd backend
    python -m app.services.follower_refresh --seed semihmutsuz

A daily cron is the trigger. New followers are ready after the next run, and
that run also refreshes everyone already on the list. There is no webhook.

    10 4 * * * cd /path/to/movieswrapped/backend && python -m app.services.follower_refresh --seed semihmutsuz

Letterboxd's own poster for every top-rated film comes from the film page
(--letterboxd-posters, run from a home IP). When Letterboxd has no poster,
TMDB is the last-resort fallback, and only when the release year matches.
--overwrite replaces poster URLs that are already stored:

    python -m app.services.follower_refresh --letterboxd-posters --overwrite --year 2026

The client that read these diaries from a home network is curl_cffi with
chrome131 impersonation. Followers pagination follows the ``a.next`` link only.
Leave about 1.5 seconds between requests. On a Cloudflare 403, wait 90 seconds
and try that request once more. A failure leaves any file already stored.

Diary HTML is Cloudflare-challenged from this project's datacenter hosts. Run
the scrape command from a home network. Commit backend/data/year_wrapped
afterwards so the site can serve the files.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Optional
from urllib.parse import urljoin

from app.services.diary_year import (
    BASE_URL,
    DiaryYearError,
    Fetch,
    FetchedPage,
    HEADERS,
    _attach_posters,
    _tmdb_poster,
    _classify,
    compute_year_stats,
    load_stored_year,
    scrape_diary_year,
    store_root,
    stored_year_path,
    write_stored_year,
)

from app.services.letterboxd_posters import (
    LetterboxdBlocked,
    PosterResolver,
    film_slug,
    is_letterboxd_poster_url,
    poster_source_for_url,
)

PAGE_DELAY_SECONDS = 1.5
PAGE_RETRY_DELAY_SECONDS = 90.0
PAGE_ATTEMPTS = 2
USER_DELAY_SECONDS = 1.5
USER_DEADLINE_SECONDS = 180
MAX_FOLLOWER_PAGES = 40
_chrome: Any = None


def chrome131_fetch(url: str, timeout: int) -> FetchedPage:
    """One shared chrome131 session. This is the client that passed Cloudflare at home."""
    global _chrome
    started = time.perf_counter()
    try:
        from curl_cffi import requests as cffi_requests
    except Exception:
        from app.services.diary_year import _default_fetch
        return _default_fetch(url, timeout)
    if _chrome is None:
        session = cffi_requests.Session(impersonate="chrome131")
        session.headers.update({
            "Accept": HEADERS["Accept"],
            "Accept-Language": HEADERS["Accept-Language"],
            "Referer": HEADERS["Referer"],
        })
        _chrome = session
    # Letterboxd sets a cookie on the first response that gets every later request on
    # this session a 403 (home pilot, Dec 10). Send each request without it.
    _chrome.cookies.clear()
    try:
        response = _chrome.get(url, timeout=timeout)
    except Exception as exc:  # timeout, reset, DNS
        # Raise the batch's own error so callers retry it. A failed page returned as
        # "not ok" would end a diary early and store it as if it were complete.
        raise DiaryYearError(
            "network_error",
            f"Network error fetching {url}: {type(exc).__name__}: {exc}"[:300],
            {"url": url, "elapsed_ms": int((time.perf_counter() - started) * 1000)},
        ) from exc
    headers = {str(key): str(value) for key, value in dict(response.headers).items()}
    return FetchedPage(
        status_code=int(response.status_code),
        text=response.text or "",
        headers=headers,
        elapsed_ms=int((time.perf_counter() - started) * 1000),
        fetcher="curl_cffi:chrome131",
        url=url,
    )


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_followers_html(html: str) -> tuple[list[str], Optional[int], Optional[str]]:
    """Usernames on one followers page, the reported total, and the next-page path."""
    import re
    from html import unescape

    text = unescape(html or "")
    usernames = []
    seen: set[str] = set()
    for match in re.finditer(r'href="/([a-z0-9_]+)/" class="name"', text, re.IGNORECASE):
        name = match.group(1).lower()
        if name not in seen:
            seen.add(name)
            usernames.append(name)
    total = None
    # The following tab is also "N people". The followers tab is the one this job has to finish.
    count = re.search(
        r'/followers/"[^>]*title="([\d,]+)\s*people"',
        text,
        re.IGNORECASE,
    )
    if count:
        total = int(count.group(1).replace(",", ""))
    from bs4 import BeautifulSoup

    link = BeautifulSoup(text, "html.parser").select_one("a.next")
    nxt = str(link.get("href")) if link is not None and link.get("href") else None
    return usernames, total, nxt


def read_followers(
    seed: str,
    *,
    fetch: Optional[Fetch] = None,
    sleeper: Callable[[float], None] = time.sleep,
    page_delay: float = PAGE_DELAY_SECONDS,
    retry_delay: float = PAGE_RETRY_DELAY_SECONDS,
) -> dict[str, Any]:
    """Read every followers page. A challenged page is tried twice more, then the read stops."""
    fetch = fetch or chrome131_fetch
    url = f"{BASE_URL}/{seed}/followers/"
    followers: list[str] = []
    seen: set[str] = set()
    reported: Optional[int] = None
    pages: list[dict[str, Any]] = []
    for _ in range(MAX_FOLLOWER_PAGES):
        page = None
        kind = "other"
        for attempt in range(PAGE_ATTEMPTS):
            if attempt:
                sleeper(retry_delay)
            page = fetch(url, 20)
            kind = _classify(page)
            pages.append({
                "url": url,
                "http_status": page.status_code,
                "elapsed_ms": page.elapsed_ms,
                "kind": kind,
                "attempt": attempt + 1,
            })
            if kind == "ok":
                break
        if kind != "ok":
            raise DiaryYearError(
                "scrape_blocked" if kind == "blocked" else "scrape_failed",
                f"Could not read the followers list at {url}.",
                {"pages": pages, "followers_so_far": len(followers), "reported_count": reported},
            )
        found, total, nxt = parse_followers_html(page.text)
        if total is not None:
            reported = total
        for name in found:
            if name == seed or name in seen:
                continue
            seen.add(name)
            followers.append(name)
        if not nxt:
            break
        sleeper(page_delay)
        url = urljoin(BASE_URL + "/", nxt)
    else:
        raise DiaryYearError(
            "scrape_failed",
            "The followers list did not end within the page limit.",
            {"pages": pages, "followers_so_far": len(followers), "reported_count": reported},
        )
    if reported is not None and len(followers) != reported:
        raise DiaryYearError(
            "scrape_failed",
            f"Read {len(followers)} followers, but the page says {reported}.",
            {"pages": pages, "followers_so_far": len(followers), "reported_count": reported},
        )
    return {"followers": followers, "reported_count": reported, "pages": pages}


def _index_path(year: int) -> Path:
    return store_root() / str(year) / "index.json"


def _write_index(year: int, payload: dict[str, Any]) -> None:
    path = _index_path(year)
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(path)


def refresh_follower_wrapped(
    seed: str,
    year: int,
    *,
    fetch: Optional[Fetch] = None,
    sleeper: Callable[[float], None] = time.sleep,
    page_delay: float = PAGE_DELAY_SECONDS,
    user_delay: float = USER_DELAY_SECONDS,
    deadline_seconds: float = USER_DEADLINE_SECONDS,
    only: Optional[list[str]] = None,
) -> dict[str, Any]:
    """Re-read followers and rewrite each stored diary. Safe to run again after a crash."""
    fetch = fetch or chrome131_fetch
    seed = seed.strip().lstrip("@").lower()
    started = time.perf_counter()
    report: dict[str, Any] = {
        "seed": seed,
        "year": year,
        "started_at": _now(),
        "followers_complete": False,
        "followers": [],
        "reported_count": None,
        "wrote": [],
        "failed": [],
        "kept_previous": [],
    }
    if only is None:
        listing = read_followers(seed, fetch=fetch, sleeper=sleeper, page_delay=page_delay)
        followers = listing["followers"]
        report["followers"] = followers
        report["reported_count"] = listing["reported_count"]
        report["list_pages"] = listing["pages"]
        report["followers_complete"] = True
        _write_index(year, {
            "seed": seed,
            "year": year,
            "synced_at": _now(),
            "reported_count": listing["reported_count"],
            "followers": followers,
        })
        targets = [seed] + followers
    else:
        targets = []
        for name in only:
            cleaned = name.strip().lstrip("@").lower()
            if cleaned and cleaned not in targets:
                targets.append(cleaned)
        report["followers_complete"] = None
        report["only"] = targets

    for index, username in enumerate(targets):
        if index:
            sleeper(user_delay)
        user_started = time.perf_counter()
        payload = None
        error: Optional[DiaryYearError] = None
        for attempt in range(PAGE_ATTEMPTS):
            if attempt:
                sleeper(PAGE_RETRY_DELAY_SECONDS)
            try:
                payload = scrape_diary_year(
                    username,
                    year,
                    fetch=fetch,
                    sleeper=sleeper,
                    deadline_seconds=deadline_seconds,
                    allow_rss=False,
                    page_delay=page_delay,
                )
                error = None
                break
            except DiaryYearError as exc:
                error = exc
                if exc.code != "scrape_blocked":
                    break
        if error is not None or payload is None:
            item = {
                "username": username,
                "code": error.code if error is not None else "scrape_failed",
                "message": error.message if error is not None else "Diary scrape produced no result.",
                "elapsed_ms": int((time.perf_counter() - user_started) * 1000),
            }
            report["failed"].append(item)
            previous = store_root() / str(year) / f"{username}.json"
            if previous.is_file():
                report["kept_previous"].append(username)
            continue
        if (payload.get("coverage") or {}).get("partial"):
            report["failed"].append({
                "username": username,
                "code": "partial_diary",
                "message": "The diary did not finish within the page cap, so the previous file was left in place.",
                "elapsed_ms": int((time.perf_counter() - user_started) * 1000),
            })
            continue
        path = write_stored_year(payload)
        report["wrote"].append({
            "username": username,
            "path": str(path),
            "entries": (payload.get("stats") or {}).get("entry_count"),
            "elapsed_ms": int((time.perf_counter() - user_started) * 1000),
        })
    report["finished_at"] = _now()
    report["elapsed_ms"] = int((time.perf_counter() - started) * 1000)
    report_path = store_root() / str(year) / "last_report.json"
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return report


def _slug(film_url: str) -> str:
    import re
    match = re.search(r"/film/([^/?#]+)/?", film_url or "")
    return match.group(1) if match else ""


def normalize_export_entries(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Diary rows from the home-IP export. Rewatch is unknown: logged-out HTML never sets it."""
    entries: list[dict[str, Any]] = []
    for row in rows:
        title = str(row.get("title") or "").strip()
        if not title:
            continue
        rating = row.get("rating")
        if rating is not None:
            rating = float(rating)
        film_url = str(row.get("film_url") or "")
        entries.append({
            "title": title,
            "release_year": None,
            "watch_date": row.get("watch_date"),
            "rating": rating,
            "rewatch": None,
            "film_url": film_url,
            "slug": _slug(film_url),
            "viewing_url": row.get("viewing_url"),
        })
    return entries


def import_prepared_export(document: dict[str, Any], *, year: int = 2026) -> dict[str, Any]:
    """Write one stored diary per exported user, including a real empty year."""
    owner = document.get("semihmutsuz_diary")
    followers = (document.get("backfill") or {}).get("users") or []
    records = []
    if isinstance(owner, dict):
        records.append(owner)
    records.extend(followers)
    wrote: list[str] = []
    for record in records:
        username = str(record.get("username") or "").strip().lower()
        if not username:
            continue
        entries = normalize_export_entries(record.get("entries") or [])
        stats = compute_year_stats(entries)
        _attach_posters(stats)
        dates = [str(row["watch_date"]) for row in entries if row.get("watch_date")]
        page_count = int(record.get("page_count") or 1)
        pages = []
        for index, page in enumerate(record.get("pages") or []):
            if not isinstance(page, dict):
                continue
            pages.append({
                "page": index + 1,
                "count": page.get("parse_count"),
                "url": page.get("final_url") or page.get("url"),
                "elapsed_ms": page.get("ms"),
            })
        if not pages:
            pages = [{"page": 1, "count": len(entries)}]
        payload = {
            "ok": True,
            "cached": False,
            "username": username,
            "year": year,
            "source": "diary_html",
            "fetch_ms": int(record.get("ms") or 0),
            "fetcher": "curl_cffi:chrome131",
            "pages": pages,
            "page_count": page_count,
            "stats": stats,
            "entries": entries,
            "coverage": {
                "source": "diary_html",
                "partial": False,
                "diary_entries": len(entries),
                "oldest_watch": min(dates) if dates else None,
                "newest_watch": max(dates) if dates else None,
                "rewatch_known": False,
            },
        }
        write_stored_year(payload)
        wrote.append(username)
    follower_names = [name for name in wrote if name != str(document.get("owner") or "semihmutsuz")]
    _write_index(year, {
        "seed": str(document.get("owner") or "semihmutsuz"),
        "year": year,
        "synced_at": _now(),
        "reported_count": len(follower_names),
        "followers": follower_names,
        "source": "home_export",
    })
    return {"wrote": wrote, "followers": len(follower_names)}


def _stored_usernames(year: int) -> list[str]:
    """Usernames that already have a prepared diary file for this year."""
    index_path = _index_path(year)
    if index_path.is_file():
        try:
            index = json.loads(index_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            index = {}
        names = [str(index.get("seed") or "").strip().lower()]
        names.extend(str(name).strip().lower() for name in (index.get("followers") or []))
        ordered: list[str] = []
        seen: set[str] = set()
        for name in names:
            if name and name not in seen and stored_year_path(name, year).is_file():
                seen.add(name)
                ordered.append(name)
    year_dir = store_root() / str(year)
    on_disk: list[str] = []
    if year_dir.is_dir():
        for path in sorted(year_dir.glob("*.json")):
            if path.name in ("index.json", "last_report.json", "last_poster_enrich_report.json"):
                continue
            on_disk.append(path.stem.lower())
    if index_path.is_file() and ordered:
        # A diary file the followers index does not list (for example a user added by hand) still counts.
        return ordered + [name for name in on_disk if name not in seen]
    return on_disk


def enrich_stored_posters(
    year: int,
    *,
    only: Optional[list[str]] = None,
) -> dict[str, Any]:
    """Fill missing top_rated posters from TMDB. Does not contact Letterboxd."""
    if not os.getenv("TMDB_API_KEY", "").strip():
        raise DiaryYearError(
            "tmdb_key_missing",
            "Set TMDB_API_KEY before enriching posters. This step does not scrape Letterboxd.",
        )
    started = time.perf_counter()
    if only is None:
        targets = _stored_usernames(year)
    else:
        targets = []
        for name in only:
            cleaned = name.strip().lstrip("@").lower()
            if cleaned and cleaned not in targets:
                targets.append(cleaned)
    report: dict[str, Any] = {
        "year": year,
        "started_at": _now(),
        "letterboxd_contacted": False,
        "targets": targets,
        "updated": [],
        "unchanged": [],
        "skipped": [],
    }
    for username in targets:
        payload = load_stored_year(username, year)
        if payload is None:
            report["skipped"].append({"username": username, "reason": "missing_or_invalid_store"})
            continue
        stats = payload.get("stats")
        if not isinstance(stats, dict):
            report["skipped"].append({"username": username, "reason": "missing_stats"})
            continue
        before = [
            row.get("poster_url")
            for row in (stats.get("top_rated") or [])
            if isinstance(row, dict)
        ]
        _attach_posters(stats)
        after = [
            row.get("poster_url")
            for row in (stats.get("top_rated") or [])
            if isinstance(row, dict)
        ]
        filled = sum(1 for url in after if isinstance(url, str) and url)
        newly = sum(
            1
            for old, new in zip(before, after)
            if not old and isinstance(new, str) and new
        )
        if newly:
            payload["stats"] = stats
            path = write_stored_year(payload)
            report["updated"].append({
                "username": username,
                "path": str(path),
                "posters_filled": filled,
                "posters_added": newly,
            })
        else:
            report["unchanged"].append({
                "username": username,
                "posters_filled": filled,
            })
    report["finished_at"] = _now()
    report["elapsed_ms"] = int((time.perf_counter() - started) * 1000)
    report_path = store_root() / str(year) / "last_poster_enrich_report.json"
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return report


def enrich_letterboxd_posters(
    year: int,
    *,
    only: Optional[list[str]] = None,
    overwrite: bool = False,
    tmdb_fallback: bool = True,
    resolver: Optional[PosterResolver] = None,
    delay: float = 1.2,
) -> dict[str, Any]:
    """Set stats.top_rated[].poster_url to Letterboxd's poster for each film.

    One film-page request per unique film (cached by slug). A stored
    Letterboxd poster is left alone unless overwrite is set. A stored TMDB
    poster is retried against Letterboxd so a film that later gains a
    Letterboxd poster is upgraded. When Letterboxd has none, TMDB is used
    only as a last resort and only when the release year matches.
    """
    started = time.perf_counter()
    if only is None:
        targets = _stored_usernames(year)
    else:
        targets = []
        for name in only:
            cleaned = name.strip().lstrip("@").lower()
            if cleaned and cleaned not in targets:
                targets.append(cleaned)
    if resolver is None:
        configured = os.getenv("LETTERBOXD_POSTER_CACHE", "").strip()
        cache_path = Path(configured) if configured else Path(__file__).resolve().parents[2] / "tmdb_cache" / "letterboxd_posters.json"
        resolver = PosterResolver(fetch=chrome131_fetch, delay=delay, cache_path=cache_path)
    use_tmdb = tmdb_fallback and bool(os.getenv("TMDB_API_KEY", "").strip())
    report: dict[str, Any] = {
        "year": year,
        "started_at": _now(),
        "letterboxd_contacted": True,
        "overwrite": overwrite,
        "targets": targets,
        "updated": [],
        "unchanged": [],
        "skipped": [],
        "counts": {"letterboxd": 0, "tmdb_fallback": 0, "kept_existing": 0, "missing": 0},
        "blocked": False,
    }
    counts = report["counts"]
    try:
        for username in targets:
            if load_stored_year(username, year) is None:
                report["skipped"].append({"username": username, "reason": "missing_or_invalid_store"})
                continue
            # Edit the file as stored: load_stored_year() rewrites cached/fetch_ms, and
            # write_stored_year() would stamp a new generated_at on an unchanged diary.
            path = stored_year_path(username, year)
            payload = json.loads(path.read_text(encoding="utf-8"))
            stats = payload.get("stats")
            if not isinstance(stats, dict):
                report["skipped"].append({"username": username, "reason": "missing_stats"})
                continue
            changed = 0
            for row in stats.get("top_rated") or []:
                if not isinstance(row, dict):
                    continue
                stored = row.get("poster_url") if isinstance(row.get("poster_url"), str) else None
                if is_letterboxd_poster_url(stored) and not overwrite:
                    counts["kept_existing"] += 1
                    continue
                slug = film_slug(row.get("film_url"))
                poster = resolver.resolve(slug) if slug else None
                if poster and not is_letterboxd_poster_url(poster):
                    poster = None
                source = "letterboxd"
                if not poster:
                    if stored and poster_source_for_url(stored) == "tmdb":
                        counts["kept_existing"] += 1
                        if row.get("poster_source") != "tmdb":
                            row["poster_source"] = "tmdb"
                            changed += 1
                        continue
                    poster = (
                        _tmdb_poster(str(row.get("title") or ""), row.get("release_year"))
                        if use_tmdb else None
                    )
                    source = "tmdb"
                if not poster:
                    counts["missing"] += 1
                    continue
                counts["letterboxd" if source == "letterboxd" else "tmdb_fallback"] += 1
                if row.get("poster_url") != poster or row.get("poster_source") != source:
                    row["poster_url"] = poster
                    row["poster_source"] = source
                    changed += 1
            if changed:
                temporary = path.with_suffix(".json.tmp")
                temporary.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
                temporary.replace(path)
                report["updated"].append({"username": username, "path": str(path), "posters_changed": changed})
            else:
                report["unchanged"].append({"username": username})
    except LetterboxdBlocked as exc:
        report["blocked"] = True
        report["blocked_reason"] = str(exc)
    finally:
        resolver.close()
    report["resolver"] = resolver.stats
    report["finished_at"] = _now()
    report["elapsed_ms"] = int((time.perf_counter() - started) * 1000)
    report_path = store_root() / str(year) / "last_poster_enrich_report.json"
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return report


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Store full-year diaries for a member and their followers.")
    parser.add_argument("--seed", default="semihmutsuz")
    parser.add_argument("--year", type=int, default=2026)
    parser.add_argument("--users", default="", help="Comma-separated usernames to refresh or enrich without reading the followers list.")
    parser.add_argument("--user-delay", type=float, default=USER_DELAY_SECONDS)
    parser.add_argument("--page-delay", type=float, default=PAGE_DELAY_SECONDS)
    parser.add_argument("--import", dest="import_path", default="", help="Write the prepared store from a home-IP export JSON.")
    parser.add_argument(
        "--enrich-posters",
        action="store_true",
        help="Fill missing stats.top_rated posters via TMDB only. Does not scrape Letterboxd.",
    )
    parser.add_argument(
        "--letterboxd-posters",
        action="store_true",
        help="Set stats.top_rated posters from each Letterboxd film page (home IP only). TMDB is the fallback.",
    )
    parser.add_argument("--overwrite", action="store_true", help="With --letterboxd-posters: replace posters that are already stored.")
    parser.add_argument("--film-delay", type=float, default=1.2, help="Seconds between Letterboxd film page requests.")
    args = parser.parse_args(argv)
    only = [part for part in args.users.split(",") if part.strip()] or None
    if args.import_path:
        document = json.loads(Path(args.import_path).read_text(encoding="utf-8"))
        imported = import_prepared_export(document, year=args.year)
        print(json.dumps({"ok": True, "wrote": len(imported["wrote"]), "followers": imported["followers"]}, indent=2))
        return 0
    if args.letterboxd_posters:
        report = enrich_letterboxd_posters(
            args.year,
            only=only,
            overwrite=args.overwrite,
            delay=args.film_delay,
        )
        print(json.dumps({
            "ok": not report["blocked"],
            "blocked": report["blocked"],
            "counts": report["counts"],
            "updated": len(report["updated"]),
            "unchanged": len(report["unchanged"]),
            "skipped": report["skipped"],
            "resolver": report["resolver"],
            "elapsed_ms": report["elapsed_ms"],
        }, ensure_ascii=False, indent=2))
        return 2 if report["blocked"] else 0
    if args.enrich_posters:
        try:
            report = enrich_stored_posters(args.year, only=only)
        except DiaryYearError as exc:
            print(json.dumps({
                "ok": False,
                "code": exc.code,
                "message": exc.message,
                "evidence": exc.evidence,
            }, ensure_ascii=False, indent=2))
            return 2
        print(json.dumps({
            "ok": True,
            "letterboxd_contacted": False,
            "updated": len(report["updated"]),
            "unchanged": len(report["unchanged"]),
            "skipped": report["skipped"],
            "elapsed_ms": report["elapsed_ms"],
        }, ensure_ascii=False, indent=2))
        return 0
    try:
        report = refresh_follower_wrapped(
            args.seed,
            args.year,
            user_delay=args.user_delay,
            page_delay=args.page_delay,
            only=only,
        )
    except DiaryYearError as exc:
        print(json.dumps({
            "ok": False,
            "code": exc.code,
            "message": exc.message,
            "evidence": exc.evidence,
        }, ensure_ascii=False, indent=2))
        return 2
    print(json.dumps({
        "ok": not report["failed"],
        "followers": len(report["followers"]),
        "reported_count": report["reported_count"],
        "wrote": len(report["wrote"]),
        "failed": report["failed"],
        "elapsed_ms": report["elapsed_ms"],
    }, ensure_ascii=False, indent=2))
    return 0 if not report["failed"] else 1


if __name__ == "__main__":
    sys.exit(main())
