"""Year-diary Wrapped. One public Letterboxd username, one calendar year."""

from __future__ import annotations

import asyncio
import re
import time
from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import JSONResponse

from app.security import enforce_rate_limit
from app.services.diary_year import DiaryYearError, WRAPPED_YEAR, get_year_teaser
from app.services.year_compare import load_wrap_compare
from app.services.year_store import StoreUnavailable, read_published_year

router = APIRouter()

_USERNAME = re.compile(r"^[a-z0-9_]{1,30}$")

# Ready wraps don't change between batch runs, and there is no CDN in front of
# Render, so every /u view used to read the full row from Supabase (#242).
# Keep ready wraps in memory for a few minutes; "being_prepared" is never
# cached, so a wrap shows up as soon as the batch writes it.
_READY_TTL_SECONDS = 600
_READY_MAX = 500
_ready_cache: dict[tuple[str, int], tuple[float, dict[str, Any]]] = {}


def reset_ready_cache() -> None:
    _ready_cache.clear()


def _cached_ready(key: tuple[str, int]) -> dict[str, Any] | None:
    hit = _ready_cache.get(key)
    if hit is None:
        return None
    stored_at, payload = hit
    if time.monotonic() - stored_at > _READY_TTL_SECONDS:
        _ready_cache.pop(key, None)
        return None
    return payload


def _remember_ready(key: tuple[str, int], payload: dict[str, Any]) -> None:
    if len(_ready_cache) >= _READY_MAX:
        oldest = min(_ready_cache, key=lambda item: _ready_cache[item][0])
        _ready_cache.pop(oldest, None)
    _ready_cache[key] = (time.monotonic(), payload)


@router.get("/api/year-wrapped")
async def year_wrapped(
    request: Request,
    username: str = Query(""),
    year: int = Query(WRAPPED_YEAR),
):
    # Phones on one mobile carrier often share an address, and on Dec 31 they all
    # open their wrap at once. Ready wraps come from memory, so this can be generous.
    enforce_rate_limit(request, "year_wrapped", limit=120, window=60)
    handle = username.strip().lstrip("@").lower()
    if not _USERNAME.match(handle):
        raise HTTPException(status_code=400, detail={
            "error_code": "invalid_username",
            "message": "Enter a Letterboxd username (letters, numbers, underscores).",
        })
    if year < 2010 or year > WRAPPED_YEAR:
        raise HTTPException(status_code=400, detail={
            "error_code": "invalid_year",
            "message": f"Year must be between 2010 and {WRAPPED_YEAR}.",
        })
    key = (handle, year)
    payload = _cached_ready(key)
    if payload is None:
        try:
            payload = await read_published_year(handle, year)
        except StoreUnavailable:
            raise HTTPException(status_code=503, headers={"Retry-After": "3"}, detail={
                "error_code": "wrap_unavailable",
                "message": "We could not load this wrap right now. Try again in a moment.",
            })
        if payload.get("state") == "ready":
            _remember_ready(key, payload)
    compare = await load_wrap_compare(handle, year) if payload.get("state") == "ready" else None
    response = JSONResponse(content={**payload, "compare": compare})
    if payload.get("state") == "ready":
        # compare can change after a precompute commit; do not let a shared cache
        # hold an old or missing block.
        response.headers["Cache-Control"] = "no-store"
    return response


@router.get("/api/year-teaser")
async def year_teaser(request: Request, username: str = Query("")):
    """Waitlist teaser: how many films this profile has logged this year so far."""
    enforce_rate_limit(request, "year_teaser", limit=20, window=60)
    handle = username.strip().lstrip("@").lower()
    if not _USERNAME.match(handle):
        raise HTTPException(status_code=400, detail={
            "error_code": "invalid_username",
            "message": "Enter a Letterboxd username (letters, numbers, underscores).",
        })
    try:
        return await asyncio.to_thread(get_year_teaser, handle, WRAPPED_YEAR)
    except DiaryYearError as exc:
        status = 404 if exc.code == "user_not_found" else 503
        # What Letterboxd actually answered, so an odd profile can be diagnosed from the reply.
        first = (exc.evidence.get("attempts") or [{}])[0]
        return JSONResponse(status_code=status, content={
            "ok": False, "error_code": exc.code, "message": exc.message, "username": handle,
            "letterboxd_status": first.get("http_status"),
            "letterboxd_title": first.get("page_title"),
        })
