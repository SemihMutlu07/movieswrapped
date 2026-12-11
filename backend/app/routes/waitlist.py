"""Waitlist for the 2026 year wrap: save username, email and consent until the Dec 31 drop."""

from __future__ import annotations

import asyncio
import logging
import re
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import APIRouter, HTTPException, Request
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
_LOCALES = {"en", "tr"}
# Columns from migration 013. Attribution columns (014) are omitted on retry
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
    # Migration 014 is not applied yet (or the write failed). Keep the person.
    logger.warning("Waitlist insert failed with attribution columns; retrying without them")
    legacy = {key: row[key] for key in _LEGACY_ROW_KEYS if key in row}
    return await supabase_ops.insert_new(TABLE, legacy, on_conflict="username,email")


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
        raise _reject(503, "waitlist_unavailable", "We could not save your spot. Try again in a minute.")

    if inserted:
        # Only new signups get the confirmation; joining twice does not resend it.
        supabase_ops.fire_and_forget(
            mailer.send_waitlist_confirmation(
                email, username, row["locale"], row["teaser_count"], row["teaser_capped"]
            )
        )

    total = await supabase_ops.count(TABLE) if inserted else None
    position = total if total is not None and total >= SHOW_POSITION_FROM else None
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
