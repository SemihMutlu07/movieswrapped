"""Supabase year_wrapped rows: keep the last good payload, record the latest attempt beside it.

Ratings are not parsed here. Diary HTML goes through ``diary_year._rating``; this
module only copies the payload that parser already produced.

A failed, empty, or partial attempt updates ``status`` and ``last_error`` and
leaves a payload that already has entries alone. PostgREST upserts every column
you send, so the row passed to the write must already contain that kept payload.
"""

from __future__ import annotations

import copy
import logging
import re
from typing import Any, Callable, Optional

logger = logging.getLogger("letterboxd_wrapped.year_store")

STORED_STATUSES = ("ok", "failed", "private", "empty", "needs_rescrape")
ATTEMPT_BUCKETS = ("success", "failed", "private", "empty", "needs_rescrape")

# Attempts that must not become the stored diary, even when the body has rows.
UNTRUSTWORTHY = frozenset({
    "failed",
    "private",
    "empty",
    "needs_rescrape",
    "empty_year",
    "private_or_missing",
    "scrape_blocked",
    "partial",
    "scrape_failed",
    "timeout",
    "network_error",
    "rate_limited",
    "user_not_found",
    "private_diary",
})

_FILM_SLUG = re.compile(r"/film/([^/?#]+)")


def _entry_rating(value: Any) -> Optional[float]:
    if isinstance(value, bool) or value is None:
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if number > 0 else None


def diary_compare_key(payload: Any) -> Optional[tuple[Any, ...]]:
    """What compare depends on: ordered entry slugs and ratings. Metadata is ignored."""
    if not isinstance(payload, dict):
        return None
    entries = payload.get("entries")
    if not isinstance(entries, list):
        return None
    key = []
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        key.append((film_slug(entry), _entry_rating(entry.get("rating"))))
    return tuple(key)


def stored_compare_block(previous: dict[str, Any]) -> Optional[dict[str, Any]]:
    """The compare block on a stored row, from stats or legacy payload.stats."""
    if not isinstance(previous, dict):
        return None
    stats = previous.get("stats")
    if isinstance(stats, dict) and isinstance(stats.get("compare"), dict):
        return copy.deepcopy(stats["compare"])
    payload = previous.get("payload")
    payload_stats = payload.get("stats") if isinstance(payload, dict) else None
    if isinstance(payload_stats, dict) and isinstance(payload_stats.get("compare"), dict):
        return copy.deepcopy(payload_stats["compare"])
    return None


def servable_payload(payload: Any) -> bool:
    """A diary we can show: a successful body with at least one entry."""
    if not isinstance(payload, dict) or payload.get("ok") is False:
        return False
    entries = payload.get("entries")
    return isinstance(entries, list) and len(entries) > 0


def payload_is_good(payload: Any, status: Optional[str] = None) -> bool:
    """A diary we store. A needs_rescrape flag on a full diary is still that diary.

    The flag means some star values may be doubled. It is not a failed scrape,
    so the entries, including rating null, are the payload to keep.
    """
    if isinstance(payload, dict) and payload.get("needs_rescrape") is True and servable_payload(payload):
        return True
    if (status or "") in UNTRUSTWORTHY:
        return False
    return servable_payload(payload)


def coarse_status(detail: str, *, payload_good: bool, entry_count: int = 0) -> str:
    """Map a batch classification onto ok / failed / private / empty / needs_rescrape."""
    detail = (detail or "failed").strip()
    if detail in {"private", "private_or_missing", "user_not_found", "private_diary"}:
        return "private"
    if detail in {"empty", "empty_year"}:
        return "empty"
    if detail in {"needs_rescrape", "scrape_blocked", "partial", "rate_limited", "timeout", "network_error"}:
        return "needs_rescrape"
    if detail in {"failed", "scrape_failed"}:
        return "failed"
    if payload_good:
        return "ok"
    if entry_count <= 0:
        return "empty"
    return "failed"


def attempt_bucket(detail: str, entry_count: int) -> str:
    """Operator summary: success is a stored ok diary; the other four match status."""
    good = detail in {"ok", "tiny", "no_ratings", "no_reviews", "diary_not_used"} and entry_count > 0
    status = coarse_status(detail, payload_good=good, entry_count=entry_count)
    return "success" if status == "ok" else status


def _error_text(attempt: dict[str, Any], detail: str) -> str:
    raw = attempt.get("last_error") or attempt.get("reason") or detail or "failed"
    text = " ".join(str(raw).split())
    return (text or detail or "failed")[:500]


def apply_wrap_result(previous: Optional[dict[str, Any]], attempt: dict[str, Any]) -> dict[str, Any]:
    """Fold one attempt onto the stored row.

    ``previous`` is the row already in year_wrapped, or None. The returned
    payload is the latest good diary. A later null, empty, or failed attempt
    does not replace it. ``status`` and ``last_error`` always describe the
    attempt just applied. An identical re-store (same ordered entry slugs and
    ratings) of an ok diary keeps its ``compare`` block so a forced rescrape
    does not blank it. A changed diary or a non-ok status drops compare, and
    the precompute script must run again after the diary changes.
    """
    previous = previous or {}
    detail = str(attempt.get("detail_status") or attempt.get("status") or "failed")
    incoming = attempt.get("payload")
    good = payload_is_good(incoming, detail)
    prev_payload = previous.get("payload")
    prev_compare = stored_compare_block(previous)
    same_diary = (
        good
        and servable_payload(prev_payload)
        and diary_compare_key(prev_payload) == diary_compare_key(incoming)
    )
    keep = (not good) and servable_payload(prev_payload)
    if good and isinstance(incoming, dict):
        payload = copy.deepcopy(incoming)
        payload_stats = payload.get("stats")
        if isinstance(payload_stats, dict):
            payload_stats.pop("compare", None)
        stats = copy.deepcopy(attempt.get("stats") if attempt.get("stats") is not None else incoming.get("stats"))
        if isinstance(stats, dict):
            stats.pop("compare", None)
        entries = incoming.get("entries") or []
        entry_count = attempt.get("entry_count")
        entry_count = int(entry_count) if isinstance(entry_count, int) else len(entries)
        source = attempt.get("source") or incoming.get("source")
        last_error = None
    elif keep and isinstance(prev_payload, dict):
        payload = copy.deepcopy(prev_payload)
        stats = copy.deepcopy(previous.get("stats"))
        kept_count = previous.get("entry_count")
        entry_count = int(kept_count) if isinstance(kept_count, int) else len(prev_payload.get("entries") or [])
        source = previous.get("source")
        last_error = _error_text(attempt, detail)
    else:
        payload = None
        stats = None
        entry_count = 0
        source = None
        last_error = _error_text(attempt, detail)
    status = coarse_status(
        detail,
        payload_good=good,
        entry_count=int(attempt.get("entry_count") or 0),
    )
    if status == "empty" and not keep:
        last_error = None
    if isinstance(payload, dict) and payload.get("needs_rescrape") is True and servable_payload(payload):
        status = "needs_rescrape"
        last_error = None
    # An identical re-store keeps its compare; a changed diary or non-ok row
    # drops it so a stale block is never served.
    keep_compare = status == "ok" and prev_compare is not None and (same_diary or keep)
    compare_block = prev_compare if keep_compare else None
    if isinstance(stats, dict):
        if compare_block is None:
            stats.pop("compare", None)
        else:
            stats["compare"] = copy.deepcopy(compare_block)
    if isinstance(payload, dict):
        payload_stats = payload.get("stats")
        if isinstance(payload_stats, dict):
            if compare_block is None:
                payload_stats.pop("compare", None)
            else:
                payload_stats["compare"] = copy.deepcopy(compare_block)
        elif compare_block is not None:
            payload["stats"] = {"compare": copy.deepcopy(compare_block)}
    username = str(attempt.get("username") or previous.get("username") or "")
    year = attempt.get("year") if attempt.get("year") is not None else previous.get("year")
    return {
        "username": username,
        "year": int(year or 0),
        "payload": payload,
        "stats": stats,
        "entry_count": entry_count,
        "status": status,
        "last_error": last_error,
        "reason": attempt.get("reason") if attempt.get("reason") is not None else previous.get("reason"),
        "source": source,
    }


def fold_wrap_results(attempts: list[dict[str, Any]]) -> dict[str, Any]:
    stored: Optional[dict[str, Any]] = None
    for attempt in attempts:
        stored = apply_wrap_result(stored, attempt)
    return stored or {}


def film_slug(row: dict[str, Any]) -> str:
    slug = row.get("slug")
    if isinstance(slug, str) and slug.strip():
        return slug.strip().strip("/")
    match = _FILM_SLUG.search(str(row.get("film_url") or ""))
    return match.group(1) if match else ""


def _poster_url(value: Any) -> Optional[str]:
    if isinstance(value, str) and value.strip():
        return value.strip()
    return None


def _honest_pair(url: Optional[str], declared: Any) -> tuple[Optional[str], Optional[str]]:
    """A URL with the source its host allows. Never a Letterboxd label on a non-ltrbxd URL."""
    from app.services.letterboxd_posters import poster_source_for_url, truthful_poster_source

    if url is None:
        return None, None
    source = truthful_poster_source(url, declared)
    if source == "letterboxd" and poster_source_for_url(url) != "letterboxd":
        return url, None
    return url, source


def assigned_poster(row: dict[str, Any], film: Optional[dict[str, Any]]) -> tuple[Optional[str], Optional[str]]:
    """Letterboxd from films, then Letterboxd from the row, then a stored TMDB poster.

    A stored TMDB URL is labelled ``tmdb``. It is served only when neither
    side has an ``a.ltrbxd.com`` poster.
    """
    from app.services.letterboxd_posters import is_letterboxd_poster_url, poster_source_for_url

    film = film or {}
    film_url, film_source = _honest_pair(_poster_url(film.get("poster_url")), film.get("poster_source"))
    row_url, row_source = _honest_pair(_poster_url(row.get("poster_url")), row.get("poster_source"))
    if film_url and film_source == "letterboxd" and is_letterboxd_poster_url(film_url):
        return film_url, "letterboxd"
    if row_url and row_source == "letterboxd" and is_letterboxd_poster_url(row_url):
        return row_url, "letterboxd"
    if film_url and poster_source_for_url(film_url) == "tmdb":
        return film_url, "tmdb"
    if row_url and poster_source_for_url(row_url) == "tmdb":
        return row_url, "tmdb"
    return None, None


def fill_posters(
    payload: dict[str, Any],
    films_by_slug: dict[str, dict[str, Any]],
    tmdb_lookup: Optional[Callable[[str, Optional[int]], Optional[str]]] = None,
) -> dict[str, Any]:
    """Put a poster on every diary row we can, without calling Letterboxd.

    Order: films Letterboxd, row Letterboxd, stored TMDB, then a live TMDB
    search for a still-blank ``stats.top_rated`` row. Live search never
    replaces a Letterboxd URL. The lookup itself must year-check.
    """
    from app.services.letterboxd_posters import poster_source_for_url, tmdb_poster_denylist

    denied = tmdb_poster_denylist()
    stats = payload.get("stats") if isinstance(payload.get("stats"), dict) else {}
    top = [row for row in (stats.get("top_rated") or []) if isinstance(row, dict)]
    entries = [row for row in (payload.get("entries") or []) if isinstance(row, dict)]

    def apply_row(row: dict[str, Any], *, allow_tmdb: bool) -> None:
        slug = film_slug(row)
        url, source = assigned_poster(row, films_by_slug.get(slug))
        if slug.lower() in denied:
            allow_tmdb = False
            if source == "tmdb":
                url, source = None, None
        if url is None and allow_tmdb and tmdb_lookup is not None:
            year = row.get("release_year")
            if year is None:
                year = row.get("year")
            try:
                found = tmdb_lookup(str(row.get("title") or ""), year)
            except Exception:
                found = None
            if _poster_url(found) and poster_source_for_url(found) == "tmdb":
                url, source = found, "tmdb"
        if url:
            row["poster_url"] = url
            row["poster_source"] = source
        elif "poster_url" in row or "poster_source" in row:
            row["poster_url"] = None
            row["poster_source"] = None

    for row in entries:
        apply_row(row, allow_tmdb=False)
    for row in top:
        apply_row(row, allow_tmdb=True)
    by_slug = {film_slug(row): row for row in top if film_slug(row) and _poster_url(row.get("poster_url"))}
    for row in entries:
        if _poster_url(row.get("poster_url")):
            continue
        match = by_slug.get(film_slug(row))
        if not match:
            continue
        row["poster_url"] = match.get("poster_url")
        row["poster_source"] = match.get("poster_source")
    return payload


def _blank_credit(value: Any) -> bool:
    return value is None or value == [] or value == ""


def _clean_runtime(value: Any) -> Optional[int]:
    if isinstance(value, float):
        value = int(value)
    if isinstance(value, int) and value > 0:
        return value
    return None


def _clean_names(value: Any) -> Optional[list[str]]:
    if not isinstance(value, list):
        return None
    names = [str(item).strip() for item in value if str(item).strip()]
    return names or None


def fill_film_credits(
    payload: dict[str, Any],
    films_by_slug: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """Copy runtime, cast, directors, and genres from the films catalog.

    The year story uses these for hours, the longest film, and the actor card.
    A credit already on the diary row stays. Empty catalog values are ignored.
    This does not call TMDB.
    """
    stats = payload.get("stats") if isinstance(payload.get("stats"), dict) else {}
    rows = [row for row in (payload.get("entries") or []) if isinstance(row, dict)]
    rows.extend(row for row in (stats.get("top_rated") or []) if isinstance(row, dict))
    for row in rows:
        film = films_by_slug.get(film_slug(row)) or {}
        if not film:
            continue
        if _blank_credit(row.get("runtime")):
            runtime = _clean_runtime(film.get("runtime"))
            if runtime is not None:
                row["runtime"] = runtime
        for key in ("directors", "cast", "genres"):
            if not _blank_credit(row.get(key)):
                continue
            names = _clean_names(film.get(key))
            if names is not None:
                row[key] = names
    return payload


def merge_film(previous: Optional[dict[str, Any]], incoming: dict[str, Any]) -> dict[str, Any]:
    """Don't blank a stored poster or credit list with an empty incoming value.

    A real Letterboxd poster (a ltrbxd.com URL) already stored wins over a
    later TMDB poster. A source label never outranks the URL's own host.
    """
    if not previous:
        merged = dict(incoming)
        url, source = _honest_pair(_poster_url(merged.get("poster_url")), merged.get("poster_source"))
        if url:
            merged["poster_url"], merged["poster_source"] = url, source
        elif merged.get("poster_source") == "letterboxd":
            merged["poster_source"] = None
        return merged
    previous_url, previous_source = _honest_pair(_poster_url(previous.get("poster_url")), previous.get("poster_source"))
    incoming_url, incoming_source = _honest_pair(_poster_url(incoming.get("poster_url")), incoming.get("poster_source"))
    keep_letterboxd = previous_source == "letterboxd" and incoming_source != "letterboxd"
    merged = dict(previous)
    for key, value in incoming.items():
        if key == "slug":
            merged[key] = value
            continue
        if value is None or value == [] or value == "":
            continue
        if key == "poster_url" and keep_letterboxd:
            merged[key] = previous_url
            continue
        if key == "poster_source" and keep_letterboxd:
            merged[key] = previous_source
            continue
        merged[key] = value
    if _poster_url(merged.get("poster_url")):
        url, source = _honest_pair(_poster_url(merged.get("poster_url")), merged.get("poster_source"))
        merged["poster_url"], merged["poster_source"] = url, source
    return merged


def _empty_stats() -> dict[str, Any]:
    return {
        "entry_count": 0,
        "rewatch_count": None,
        "rewatch_known": False,
        "top_rated": [],
    }


def being_prepared(username: str, year: int, row: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    row = row or {}
    return {
        "ok": True,
        "state": "being_prepared",
        "username": username,
        "year": year,
        "source": "pending",
        "stored": False,
        "fetch_status": row.get("status"),
        "last_error": row.get("last_error"),
        "stats": _empty_stats(),
        "entries": [],
        "message": f"@{username}'s {year} wrap is being prepared.",
    }


def _as_ready(payload: dict[str, Any], username: str, year: int, store: str) -> dict[str, Any]:
    body = copy.deepcopy(payload)
    body["ok"] = True
    body["state"] = "ready"
    body["username"] = username
    body["year"] = year
    body["stored"] = True
    body["store"] = store
    body.setdefault("entries", [])
    if not isinstance(body.get("stats"), dict):
        body["stats"] = _empty_stats()
    else:
        # compare is served at the top level from the stored stats column; keep
        # it out of the cached payload so a stale copy cannot ride along.
        body["stats"].pop("compare", None)
    return body


async def load_wrap_map(year: int, *, columns: str = "*", page_size: int = 1000) -> Optional[dict[str, dict[str, Any]]]:
    """Every year_wrapped row for ``year``, or None when the read failed.

    None means "do not write a failed attempt": an empty dict means the table
    was read and this year has no rows yet.
    """
    from app.config import settings

    if not settings.supabase_enabled:
        return None
    from app import supabase_ops

    found: dict[str, dict[str, Any]] = {}
    offset = 0
    while True:
        page = await supabase_ops.select_strict("year_wrapped", {
            "select": columns,
            "year": f"eq.{int(year)}",
            "order": "username.asc",
            "limit": str(page_size),
            "offset": str(offset),
        })
        if page is None:
            return None
        for row in page:
            name = str(row.get("username") or "")
            if name:
                found[name] = row
        if len(page) < page_size:
            return found
        offset += page_size


def load_wraps_sync(year: int) -> Optional[dict[str, dict[str, Any]]]:
    import asyncio

    return asyncio.run(load_wrap_map(year))


# What the /u read path needs from films: poster plus the credits the story
# uses for hours, longest film, and the actor card. The batch keeps "*".
FILM_WRAP_COLUMNS = "slug,poster_url,poster_source,runtime,directors,cast,genres"
FILM_POSTER_COLUMNS = FILM_WRAP_COLUMNS
# year_wrapped columns the /u read path uses. Skips the ``stats`` copy (payload holds it) and bookkeeping.
WRAP_READ_COLUMNS = "username,year,status,last_error,payload"


async def load_film_map(slugs: list[str], *, columns: str = "*") -> Optional[dict[str, dict[str, Any]]]:
    """films rows for these slugs, or None when the read failed."""
    from app.config import settings

    if not settings.supabase_enabled:
        return None
    wanted = [slug for slug in dict.fromkeys(slugs) if slug]
    if not wanted:
        return {}
    from app import supabase_ops

    found: dict[str, dict[str, Any]] = {}
    for start in range(0, len(wanted), 80):
        chunk = wanted[start:start + 80]
        quoted = ",".join('"' + slug.replace('"', "") + '"' for slug in chunk)
        page = await supabase_ops.select_strict("films", {
            "select": columns,
            "slug": f"in.({quoted})",
        })
        if page is None:
            return None
        for row in page:
            slug = str(row.get("slug") or "")
            if slug:
                found[slug] = row
    return found


def load_films_sync(slugs: list[str]) -> Optional[dict[str, dict[str, Any]]]:
    import asyncio

    return asyncio.run(load_film_map(slugs))


class StoreUnavailable(Exception):
    """The database did not answer, so we don't know whether this wrap exists."""


async def load_wrap_row(username: str, year: int) -> Optional[dict[str, Any]]:
    """The stored row, or None when there is none. Raises StoreUnavailable when the read failed."""
    from app.config import settings

    if not settings.supabase_enabled:
        return None
    from app import supabase_ops

    rows = await supabase_ops.select_strict("year_wrapped", {
        "select": WRAP_READ_COLUMNS,
        "username": f"eq.{username}",
        "year": f"eq.{int(year)}",
        "limit": "1",
    })
    if rows is None:
        raise StoreUnavailable(username)
    return rows[0] if rows else None


async def read_published_year(username: str, year: int) -> dict[str, Any]:
    """Supabase diary, then the static JSON file, then a being-prepared shell.

    Letterboxd is not fetched. Posters come from ``films`` Letterboxd, then
    the row's Letterboxd URL, then a stored TMDB poster. A still-blank
    top-rated row may take a live TMDB poster when the release year matches.
    Credits (runtime, cast, directors, genres) still come from the films
    catalog. Letterboxd always overrides TMDB.
    """
    from app.services.diary_year import _tmdb_poster, load_stored_year

    unavailable: Optional[StoreUnavailable] = None
    try:
        row = await load_wrap_row(username, year)
    except StoreUnavailable as exc:
        row, unavailable = None, exc
    chosen: Optional[dict[str, Any]] = None
    store = "supabase"
    if row and servable_payload(row.get("payload")):
        chosen = row["payload"]
    else:
        static = load_stored_year(username, year)
        if static and servable_payload(static):
            chosen = static
            store = "static"
        elif static is not None:
            chosen = static
            store = "static"
        elif row and row.get("status") == "empty":
            chosen = row.get("payload") if isinstance(row.get("payload"), dict) else {
                "ok": True,
                "username": username,
                "year": year,
                "source": "diary_html",
                "stats": _empty_stats(),
                "entries": [],
            }
            store = "supabase"
        elif unavailable:
            raise unavailable  # never tell someone with a finished wrap that it isn't ready
        else:
            return being_prepared(username, year, row)

    slugs = []
    for entry in (chosen.get("entries") or []):
        if isinstance(entry, dict):
            slug = film_slug(entry)
            if slug:
                slugs.append(slug)
    stats = chosen.get("stats") if isinstance(chosen.get("stats"), dict) else {}
    for entry in (stats.get("top_rated") or []):
        if isinstance(entry, dict):
            slug = film_slug(entry)
            if slug:
                slugs.append(slug)
    films = await load_film_map(slugs, columns=FILM_WRAP_COLUMNS)
    published = _as_ready(chosen, username, year, store)
    catalog = films or {}
    fill_posters(published, catalog, tmdb_lookup=_tmdb_poster)
    fill_film_credits(published, catalog)
    return published
