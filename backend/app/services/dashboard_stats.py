"""Numbers for the admin overview, read live from Supabase.

Everything here is a count. Usernames are read only to match a signup with its
stored wrap and never leave this module; email addresses are never read.
A failed read is reported as None, so the page can say "could not load"
instead of showing a zero that is not true.
"""

from __future__ import annotations

import asyncio
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from typing import Any, Optional

from app import supabase_ops
from app.config import settings
from app.services.diary_year import WRAPPED_YEAR

SIGNUP_GOAL = 1000
DROP_DAY = date(2026, 12, 31)
ISTANBUL = timezone(timedelta(hours=3))  # no daylight saving, and Render has no tzdata guarantee
CHART_DAYS = 30
PAGE = 1000

SIGNUP_COLUMNS = "username,status,locale,source,created_at"
ATTRIBUTION_COLUMNS = SIGNUP_COLUMNS + ",country,heard_from"  # migration 015

# year_wrapped statuses that are a final "nothing to wrap". Must match
# NOWRAP_STATUS in scripts/send_year_wraps.py (a test compares the two).
NO_WRAP = frozenset({"private", "private_or_missing", "empty", "empty_year", "diary_not_used"})

LANGUAGES = {"en": "English", "tr": "Turkish", "es": "Spanish", "id": "Indonesian",
             "pt-br": "Portuguese (Brazil)", "zh-tw": "Chinese (Traditional)"}

# Plain names for the signup sources and "how did you hear" answers.
PLACES = {"google": "Google", "chatgpt": "ChatGPT", "x": "X", "instagram": "Instagram", "tiktok": "TikTok",
          "letterboxd": "Letterboxd", "friend": "A friend", "other": "Other", "direct": "Direct",
          "reddit": "Reddit", "bing": "Bing", "email": "Confirmation email", "share-link": "Invite link", "guide": "Guide pages", "404": "404 page"}


async def _all_rows(table: str, params: dict[str, str]) -> Optional[list[dict[str, Any]]]:
    """Every row, page by page. None when any page failed."""
    rows: list[dict[str, Any]] = []
    while True:
        page = await supabase_ops.select_strict(table, {**params, "limit": str(PAGE), "offset": str(len(rows))})
        if page is None:
            return None
        rows.extend(page)
        if len(page) < PAGE:
            return rows


async def _signups() -> tuple[Optional[list[dict[str, Any]]], bool]:
    """Waitlist rows, and whether the attribution columns exist."""
    rows = await _all_rows("year_requests", {"select": ATTRIBUTION_COLUMNS, "order": "id.asc"})
    if rows is not None:
        return rows, True
    return await _all_rows("year_requests", {"select": SIGNUP_COLUMNS, "order": "id.asc"}), False


def _local_day(value: Any) -> Optional[date]:
    try:
        moment = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(ISTANBUL).date()


def _ranked(rows: list[dict[str, Any]], key: str, names: Optional[dict[str, str]] = None, top: int = 8) -> list[dict[str, Any]]:
    """Largest first; the tail is folded into "other" and "not set" always comes last."""
    counts: Counter = Counter()
    missing = 0
    for row in rows:
        raw = row.get(key)
        label = raw.strip() if isinstance(raw, str) else ""
        if label:
            counts[(names or {}).get(label.lower(), label)] += 1
        else:
            missing += 1
    ranked = sorted(counts.items(), key=lambda item: (-item[1], item[0]))
    shown, tail = (ranked, []) if len(ranked) <= top else (ranked[: top - 1], ranked[top - 1:])
    if tail:
        shown.append((f"{len(tail)} others", sum(n for _, n in tail)))
    if missing:
        shown.append(("not set", missing))
    total = len(rows) or 1
    peak = max((n for _, n in shown), default=1)
    return [
        {"label": label, "count": n, "percent": round(100 * n / total), "width": round(100 * n / peak, 1)}
        for label, n in shown
    ]


def daily_series(rows: list[dict[str, Any]], today: date) -> list[dict[str, Any]]:
    """Signups per Istanbul day, from the first signup (at most CHART_DAYS back) to today."""
    counts = Counter(day for day in (_local_day(row.get("created_at")) for row in rows) if day)
    if not counts:
        return []
    start = max(min(counts), today - timedelta(days=CHART_DAYS - 1))
    days = [start + timedelta(days=i) for i in range((today - start).days + 1)]
    return [{"day": day, "count": counts.get(day, 0)} for day in days]


def nice_ceiling(value: int) -> int:
    """Smallest 1/2/4/5 x 10^n at or above value, with a whole-number midpoint."""
    step = 1
    while True:
        for base in (2, 4, 10):
            if base * step >= value:
                return base * step
        step *= 10


def chart(series: list[dict[str, Any]], width: int = 720, height: int = 190) -> Optional[dict[str, Any]]:
    """Column geometry for the template's inline SVG."""
    if not series:
        return None
    left, right, top, bottom = 34, 4, 18, 24
    ceiling = nice_ceiling(max(point["count"] for point in series))
    slot = (width - left - right) / len(series)
    bar = min(24.0, max(3.0, slot - 4))
    plot = height - top - bottom
    peak = max(range(len(series)), key=lambda i: series[i]["count"])
    every = max(1, -(-len(series) // 8))
    columns = []
    for i, point in enumerate(series):
        tall = plot * point["count"] / ceiling
        last = i == len(series) - 1
        columns.append({
            "slot_x": round(left + i * slot, 1), "slot_w": round(slot, 1),
            "x": round(left + i * slot + (slot - bar) / 2, 1), "w": round(bar, 1),
            "y": round(top + plot - tall, 1), "h": round(tall, 1), "r": round(min(4, tall, bar / 2), 1),
            "mid": round(left + (i + 0.5) * slot, 1),
            "count": point["count"], "label": f"{point['day'].day} {point['day']:%b}",
            "tick": (len(series) - 1 - i) % every == 0,
            "show_value": i == peak or last, "today": last,
        })
    return {
        "width": width, "height": height, "left": left, "right": width - right, "base": top + plot,
        "grid": [{"y": round(top + plot * (1 - f), 1), "label": f"{int(ceiling * f):,}"} for f in (1, 0.5)],
        "columns": columns,
    }


def readiness(rows: list[dict[str, Any]], wraps: Optional[list[dict[str, Any]]]) -> Optional[dict[str, Any]]:
    """What the Dec 31 sender would do with each unsent signup. None when year_wrapped was not read.

    The sender can also fall back to a wrap file in the repo, so it may reach a few more people.
    """
    if wraps is None:
        return None
    stored = {str(row.get("username") or "").lower(): row for row in wraps}
    ready = why = missing = 0
    waiting = [row for row in rows if row.get("status") in ("waiting", "fetched", "failed")]
    for row in waiting:
        wrap = stored.get(str(row.get("username") or "").lower())
        if wrap and int(wrap.get("entry_count") or 0) > 0:
            ready += 1
        elif wrap and wrap.get("status") in NO_WRAP:
            why += 1
        else:
            missing += 1
    total = len(waiting)
    parts = [("ready", "Wrap ready", ready), ("why", "No wrap, gets the “why” email", why),
             ("missing", "Diary not fetched yet", missing)]
    return {
        "total": total, "ready": ready, "missing": missing,
        "percent": round(100 * ready / total) if total else 0,
        "parts": [{"key": key, "label": label, "count": n, "width": 100 * n / total if total else 0}
                  for key, label, n in parts],
        "stored": len(wraps),
    }


def summarize_signups(rows: list[dict[str, Any]], attribution: bool, now: datetime) -> dict[str, Any]:
    today = now.astimezone(ISTANBUL).date()
    listed = [row for row in rows if row.get("status") != "removed"]
    per_day = Counter(_local_day(row.get("created_at")) for row in listed)
    week = sum(per_day.get(today - timedelta(days=i), 0) for i in range(7))
    series = daily_series(listed, today)
    return {
        "total": len(listed),
        "removed": len(rows) - len(listed),
        "sent": sum(row.get("status") == "sent" for row in rows),
        "failed": sum(row.get("status") == "failed" for row in rows),
        "goal": SIGNUP_GOAL,
        "goal_percent": min(100, round(100 * len(listed) / SIGNUP_GOAL)),
        "today": per_day.get(today, 0),
        "yesterday": per_day.get(today - timedelta(days=1), 0),
        "week": week,
        "series": series,
        "chart": chart(series),
        "columns_ready": attribution,
        "breakdowns": [
            ("Source", _ranked(listed, "source", PLACES)),
            ("Country", _ranked(listed, "country") if attribution else []),
            ("Language", _ranked(listed, "locale", LANGUAGES)),
            ("How they heard", _ranked(listed, "heard_from", PLACES) if attribution else []),
        ],
    }


async def _runs() -> Optional[list[dict[str, Any]]]:
    """Analysis runs still stored (they expire after settings.run_retention_days)."""
    return await _all_rows("ops_runs", {"select": "created_at,ok,total_films,error_code", "order": "created_at.desc"})


def summarize_runs(rows: list[dict[str, Any]], now: datetime) -> dict[str, Any]:
    today = now.astimezone(ISTANBUL).date()
    ok = sum(row.get("ok") is True for row in rows)
    failed = sum(row.get("ok") is False for row in rows)
    films = [row["total_films"] for row in rows if isinstance(row.get("total_films"), int)]
    days = [_local_day(row.get("created_at")) for row in rows]
    return {
        "total": len(rows), "failed": failed,
        "success_percent": round(100 * ok / (ok + failed)) if ok + failed else None,
        "week": sum(1 for day in days if day and (today - day).days < 7),
        "average_films": round(sum(films) / len(films)) if films else None,
        "retention_days": settings.run_retention_days,
    }


async def load_overview(now: Optional[datetime] = None) -> dict[str, Any]:
    now = now or datetime.now(timezone.utc)
    local = now.astimezone(ISTANBUL)
    overview: dict[str, Any] = {
        "connected": settings.supabase_enabled,
        "updated": f"{local.day} {local:%b, %H:%M}",
        "days_left": (DROP_DAY - local.date()).days,
        "signups": None, "readiness": None, "runs": None,
    }
    if not settings.supabase_enabled:
        return overview
    (rows, attribution), wraps, runs = await asyncio.gather(
        _signups(),
        _all_rows("year_wrapped", {"select": "username,status,entry_count", "year": f"eq.{WRAPPED_YEAR}", "order": "username.asc"}),
        _runs(),
    )
    if rows is not None:
        overview["signups"] = summarize_signups(rows, attribution, now)
        overview["readiness"] = readiness(rows, wraps)
    if runs is not None:
        overview["runs"] = summarize_runs(runs, now)
    return overview
