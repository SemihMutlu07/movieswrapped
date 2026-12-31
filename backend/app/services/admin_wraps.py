"""Live year_wrapped rows for the admin analysis page.

Reads every year_wrapped row for one year in 1000-row pages through
``supabase_ops.select_strict``. A failed or disabled read returns ``ok=False``
with empty structures, so the page can say "couldn't load" instead of showing
zeros that are not true. Only the columns listed in ``COLUMNS`` are read;
emails and secrets are never selected.

Rows are sorted by username ascending (case-insensitive), which matches the
``username.asc`` order requested from PostgREST and keeps paging stable.
"""

from __future__ import annotations

import json
import math
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from app import supabase_ops
from app.config import settings

ISTANBUL = timezone(timedelta(hours=3))  # no daylight saving, no tzdata guarantee
PAGE = 1000
DEFAULT_YEAR = 2026
COLUMNS = "username,year,status,entry_count,source,generated_at,last_error,stats"
MAX_ERROR_CHARS = 240

# status -> (status_key, status_label). Legacy values from migration 016 map to
# their closest current bucket; anything else is "other".
STATUS_MAP: dict[str, tuple[str, str]] = {
    "ok": ("ok", "Ready"),
    "needs_rescrape": ("warn", "Needs rescrape"),
    "empty": ("muted", "Empty year"),
    "empty_year": ("muted", "Empty year"),
    "private": ("muted", "Private"),
    "private_or_missing": ("muted", "Private"),
    "failed": ("bad", "Failed"),
    "tiny": ("other", "Tiny"),
    "no_ratings": ("other", "No ratings"),
    "no_reviews": ("other", "No reviews"),
    "diary_not_used": ("other", "Diary not used"),
    "scrape_blocked": ("other", "Scrape blocked"),
    "partial": ("other", "Partial"),
}


def _int(value: Any) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return 0


def _rating(stats: Any) -> Optional[float]:
    """Numeric stats.average_rating, or None when missing or not a number."""
    if isinstance(stats, str):
        try:
            stats = json.loads(stats)
        except ValueError:
            return None
    if not isinstance(stats, dict):
        return None
    value = stats.get("average_rating")
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    number = float(value)
    return number if math.isfinite(number) else None


def _normalize(row: dict[str, Any]) -> dict[str, Any]:
    raw_status = row.get("status")
    status = raw_status if isinstance(raw_status, str) else ""
    key, label = STATUS_MAP.get(status, ("other", status or "Other"))
    filter_status = "ok" if status == "ok" else "needs_rescrape" if status == "needs_rescrape" else "failed" if status == "failed" else "empty" if status in ("empty", "empty_year") else "private" if status in ("private", "private_or_missing") else "other"
    generated_at = row.get("generated_at")
    last_error = row.get("last_error")
    if isinstance(last_error, str) and len(last_error) > MAX_ERROR_CHARS:
        last_error = last_error[:MAX_ERROR_CHARS - 1] + "…"
    source = row.get("source")
    username = row.get("username")
    return {
        "username": username if isinstance(username, str) else "",
        "status": status,
        "filter_status": filter_status,
        "status_key": key,
        "status_label": label,
        "source": source if isinstance(source, str) else "",
        "films": _int(row.get("entry_count")),
        "rating": _rating(row.get("stats")),
        "generated_at": generated_at if isinstance(generated_at, str) else None,
        "error": last_error if isinstance(last_error, str) else None,
    }


async def _all_rows(year: int) -> Optional[list[dict[str, Any]]]:
    """Every year_wrapped row for the year, page by page. None when any page failed."""
    rows: list[dict[str, Any]] = []
    params = {
        "select": COLUMNS,
        "year": f"eq.{year}",
        "order": "username.asc",
    }
    while True:
        page = await supabase_ops.select_strict(
            "year_wrapped", {**params, "limit": str(PAGE), "offset": str(len(rows))}
        )
        if page is None:
            return None
        rows.extend(page)
        if len(page) < PAGE:
            return rows


def _empty_summary() -> dict[str, Any]:
    return {
        "total": 0, "ok": 0, "needs_rescrape": 0, "empty": 0,
        "private": 0, "failed": 0, "other": 0, "avg_films": None,
    }


def _summarize(wraps: list[dict[str, Any]]) -> dict[str, Any]:
    counts = {"ok": 0, "needs_rescrape": 0, "empty": 0, "private": 0, "failed": 0, "other": 0}
    for wrap in wraps:
        status = wrap["status"]
        if status in ("ok", "needs_rescrape", "failed"):
            counts[status] += 1
        elif status in ("empty", "empty_year"):
            counts["empty"] += 1
        elif status in ("private", "private_or_missing"):
            counts["private"] += 1
        else:
            counts["other"] += 1
    films = [wrap["films"] for wrap in wraps]
    return {
        "total": len(wraps),
        **counts,
        "avg_films": round(sum(films) / len(films), 1) if films else None,
    }


def _updated(now: Optional[datetime] = None) -> str:
    local = (now or datetime.now(timezone.utc)).astimezone(ISTANBUL)
    return f"{local.day} {local:%b, %H:%M}"


async def load_admin_wraps(year: int = DEFAULT_YEAR, now: Optional[datetime] = None) -> dict[str, Any]:
    """Live wraps for ``year``. ``ok`` is False when Supabase is off or any page failed."""
    result: dict[str, Any] = {
        "ok": False,
        "updated": _updated(now),
        "wraps": [],
        "summary": _empty_summary(),
    }
    if not settings.supabase_enabled:
        return result
    rows = await _all_rows(year)
    if rows is None:
        return result
    wraps = [_normalize(row) for row in rows]
    wraps.sort(key=lambda item: item["username"].lower())
    result["ok"] = True
    result["wraps"] = wraps
    result["summary"] = _summarize(wraps)
    return result
