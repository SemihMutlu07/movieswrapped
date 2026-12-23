"""Waitlist for the 2026 year wrap: save username, email and consent until the Dec 31 drop."""

from __future__ import annotations

import asyncio
import hmac
import logging
import re
import time
from collections import deque
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse
from pydantic import BaseModel

from app import supabase_ops
from app.config import settings
from app.security import enforce_rate_limit
from app.services import mailer
from app.services.diary_year import WRAPPED_YEAR, DiaryYearError, get_year_teaser
from app.services.signup_attribution import collect_attribution, header_country

logger = logging.getLogger("letterboxd_wrapped.waitlist")
router = APIRouter()

TABLE = "year_requests"
# Below this many signups the page says "you're on the list" instead of a small queue number.
SHOW_POSITION_FROM = 100
_USERNAME = re.compile(r"^[a-z0-9_]{1,30}$")
_EMAIL = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")
_LOCALES = {"en", "tr", "es", "id", "pt-br", "zh-tw"}
# Columns from migration 013. Attribution columns (015) are omitted on retry
# so a signup still saves if that migration has not been applied yet.
_LEGACY_ROW_KEYS = (
    "username",
    "email",
    "consent_at",
    "source",
    "locale",
    "teaser_count",
    "teaser_capped",
)


class JoinRequest(BaseModel):
    username: str = ""
    email: str = ""
    consent: bool = False
    source: Optional[str] = None
    locale: Optional[str] = None
    referrer: Optional[str] = None
    utm_source: Optional[str] = None
    utm_medium: Optional[str] = None
    utm_campaign: Optional[str] = None
    landing_path: Optional[str] = None
    browser_language: Optional[str] = None
    country: Optional[str] = None
    heard_from: Optional[str] = None
    heard_from_detail: Optional[str] = None


def _reject(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status_code=status, detail={"error_code": code, "message": message})


async def _insert_signup(row: dict[str, Any]) -> bool | None:
    inserted = await supabase_ops.insert_new(TABLE, row, on_conflict="username,email")
    extra = [key for key in row if key not in _LEGACY_ROW_KEYS]
    if inserted is not None or not extra:
        return inserted
    # Migration 015 is not applied yet (or the write failed). Keep the person.
    logger.warning("Waitlist insert failed with attribution columns; retrying without them")
    legacy = {key: row[key] for key in _LEGACY_ROW_KEYS if key in row}
    return await supabase_ops.insert_new(TABLE, legacy, on_conflict="username,email")


async def _ticket_number(username: str, email: str, inserted: bool) -> int | None:
    """The number on the ticket. Someone who joins again gets the one from their first signup.

    Rows are never deleted (leaving only scrubs the email), so counting up to a row's id is stable.
    """
    if inserted:
        number = await supabase_ops.count(TABLE)
    else:
        rows = await supabase_ops.select(
            TABLE, {"select": "id", "username": f"eq.{username}", "email": f"eq.{email}", "limit": "1"}
        )
        number = await supabase_ops.count(TABLE, {"id": f"lte.{rows[0]['id']}"}) if rows else None
    return number if number is not None and number >= SHOW_POSITION_FROM else None


# When a signup could not be saved, by this process. The health check reads it,
# because a dead database cannot record its own failure.
_failed_saves: deque[float] = deque(maxlen=500)
FAILED_SAVES_WINDOW = 30 * 60


def _note_failed_save() -> None:
    _failed_saves.append(time.monotonic())
    logger.error("A signup could not be saved")
    # Best effort: shows on the admin dashboard if the database is back. No username or email.
    supabase_ops.fire_and_forget(supabase_ops.insert("ops_worker_events", {
        "event_type": "signup_save_failed",
        "meta": {"message": "A signup could not be saved", "source": "waitlist", "severity": "error"},
    }))


def recent_failed_saves() -> int:
    since = time.monotonic() - FAILED_SAVES_WINDOW
    return sum(1 for moment in _failed_saves if moment >= since)


@router.get("/health/waitlist")
async def waitlist_health(request: Request):
    """503 when signups can't be saved right now, or some weren't in the last 30 minutes.

    Read-only: it never creates a test signup. The GitHub health check calls it every 15 minutes.
    """
    enforce_rate_limit(request, "waitlist_health", limit=30, window=60)
    readable = await supabase_ops.count(TABLE) is not None
    failed = recent_failed_saves()
    healthy = readable and failed == 0
    return JSONResponse(
        status_code=200 if healthy else 503,
        content={"ok": healthy, "database": readable, "failed_signups_30m": failed},
        headers={"Cache-Control": "no-store"},
    )


@router.post("/api/waitlist")
async def join_waitlist(request: Request, body: JoinRequest):
    enforce_rate_limit(request, "waitlist", limit=5, window=60)
    username = body.username.strip().lstrip("@").lower()
    email = body.email.strip().lower()
    if not _USERNAME.match(username):
        raise _reject(400, "invalid_username", "Enter a Letterboxd username (letters, numbers, underscores).")
    if len(email) > 254 or not _EMAIL.match(email):
        raise _reject(400, "invalid_email", "Enter a valid email address.")
    if body.consent is not True:
        raise _reject(400, "consent_required", "Tick the box so we can email you your wrap.")
    if not settings.supabase_enabled:
        raise _reject(503, "waitlist_unavailable", "The waitlist is not open yet. Try again soon.")

    teaser: Optional[dict] = None
    try:
        teaser = await asyncio.to_thread(get_year_teaser, username, WRAPPED_YEAR)
    except DiaryYearError as exc:
        if exc.code == "user_not_found":
            raise _reject(404, "user_not_found", f"Letterboxd has no profile named @{username}.")
        # A blocked or odd feed must not stop a real person from joining.

    locale = (body.locale or "").strip().lower()
    row = {
        "username": username,
        "email": email,
        "consent_at": datetime.now(timezone.utc).isoformat(),
        "locale": locale if locale in _LOCALES else "en",
        "teaser_count": teaser["film_count"] if teaser else None,
        "teaser_capped": bool(teaser and teaser.get("capped")),
        **collect_attribution(
            campaign=body.source,
            referrer=body.referrer,
            utm_source=body.utm_source,
            utm_medium=body.utm_medium,
            utm_campaign=body.utm_campaign,
            landing_path=body.landing_path,
            browser_language=body.browser_language,
            country=body.country,
            header_country_code=header_country(request.headers),
            heard_from=body.heard_from,
            heard_from_detail=body.heard_from_detail,
        ),
    }
    inserted = await _insert_signup(row)
    if inserted is None:
        _note_failed_save()
        raise _reject(503, "waitlist_unavailable", "We could not save your spot. Try again in a minute.")

    position = await _ticket_number(username, email, inserted)
    if inserted:
        # Only new signups get the confirmation; joining twice does not resend it.
        supabase_ops.fire_and_forget(
            mailer.send_waitlist_confirmation(
                email, username, row["locale"], row["teaser_count"], row["teaser_capped"], position
            )
        )

    return {
        "ok": True,
        "on_list": True,
        "already_joined": not inserted,
        "position": position,
        "username": username,
        "film_count": teaser["film_count"] if teaser else None,
        "capped": bool(teaser and teaser.get("capped")),
        "source": row["source"],
    }


# ---------------------------------------------------------------- leave (unsubscribe + delete)

_TOKEN = re.compile(r"^[0-9a-f]{32}$")
# Rows still holding a real address. 'sent' rows already had theirs scrubbed.
_LEAVABLE = "in.(waiting,fetched,failed)"


def _leave_params(u: str, t: str) -> tuple[str, str] | None:
    username = (u or "").strip().lstrip("@").lower()
    token = (t or "").strip().lower()
    if not _USERNAME.match(username) or not _TOKEN.match(token):
        return None
    return username, token


def _html(page: str, status: int = 200) -> HTMLResponse:
    # Never cached: the page reflects a change to someone's data.
    return HTMLResponse(page, status_code=status, headers={"Cache-Control": "no-store"})


@router.get("/api/waitlist/leave")
async def leave_confirm(request: Request, u: str = "", t: str = "", lang: str = "en"):
    """Confirm page. A GET never removes anyone, so link scanners in mail filters can't."""
    parsed = _leave_params(u, t)
    if not parsed:
        return _html(mailer.build_leave_page(lang, "bad"), 400)
    username, token = parsed
    action = f"/api/waitlist/leave?u={username}&t={token}&lang={mailer._lang(lang)}"
    return _html(mailer.build_leave_page(lang, "ask", username, action))


@router.post("/api/waitlist/leave")
async def leave_waitlist(request: Request, u: str = "", t: str = "", lang: str = "en"):
    """Remove the signup and scrub its email. Also the RFC 8058 one-click target.

    The answer is the same whether or not a row matched, so the link can't be
    used to probe who is on the list.
    """
    enforce_rate_limit(request, "waitlist_leave", limit=10, window=60)
    parsed = _leave_params(u, t)
    if not parsed:
        return _html(mailer.build_leave_page(lang, "bad"), 400)
    username, token = parsed
    if not settings.supabase_enabled:
        raise _reject(503, "waitlist_unavailable", "Try again in a minute.")

    rows = await supabase_ops.select_strict(
        TABLE, {"select": "id,email", "username": f"eq.{username}", "status": _LEAVABLE}
    )
    if rows is None:
        raise _reject(503, "waitlist_unavailable", "We could not remove you. Try again in a minute.")
    for row in rows:
        expected = mailer.leave_token(username, row.get("email") or "")
        if expected and hmac.compare_digest(expected, token):
            saved = await supabase_ops.update(
                TABLE, {"id": f"eq.{row['id']}"}, {"status": "removed", "email": f"removed-{row['id']}"}
            )
            if not saved:
                raise _reject(503, "waitlist_unavailable", "We could not remove you. Try again in a minute.")
            logger.info("Waitlist row #%s left the list", row["id"])
            break
    return _html(mailer.build_leave_page(lang, "done"))
