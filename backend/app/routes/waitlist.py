"""Waitlist for the 2026 year wrap: save username, email and consent until the Dec 31 drop."""

from __future__ import annotations

import asyncio
import re
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from app import supabase_ops
from app.config import settings
from app.security import enforce_rate_limit
from app.services import mailer
from app.services.diary_year import WRAPPED_YEAR, DiaryYearError, get_year_teaser

router = APIRouter()

TABLE = "year_requests"
# Below this many signups the page says "you're on the list" instead of a small queue number.
SHOW_POSITION_FROM = 100
_USERNAME = re.compile(r"^[a-z0-9_]{1,30}$")
_EMAIL = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")
_SOURCE = re.compile(r"^[a-z0-9_-]{1,20}$")
_LOCALES = {"en", "tr"}


class JoinRequest(BaseModel):
    username: str = ""
    email: str = ""
    consent: bool = False
    source: Optional[str] = None
    locale: Optional[str] = None


def _reject(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status_code=status, detail={"error_code": code, "message": message})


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

    source = (body.source or "").strip().lower()
    locale = (body.locale or "").strip().lower()
    row = {
        "username": username,
        "email": email,
        "consent_at": datetime.now(timezone.utc).isoformat(),
        "source": source if _SOURCE.match(source) else "direct",
        "locale": locale if locale in _LOCALES else "en",
        "teaser_count": teaser["film_count"] if teaser else None,
        "teaser_capped": bool(teaser and teaser.get("capped")),
    }
    inserted = await supabase_ops.insert_new(TABLE, row, on_conflict="username,email")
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
    }
