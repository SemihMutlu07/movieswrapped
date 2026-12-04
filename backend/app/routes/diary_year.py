"""Year-diary Wrapped. One public Letterboxd username, one calendar year."""

from __future__ import annotations

import asyncio
import re

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import JSONResponse

from app.security import enforce_rate_limit
from app.services.diary_year import DiaryYearError, WRAPPED_YEAR, get_year_teaser, get_year_wrapped

router = APIRouter()

_USERNAME = re.compile(r"^[a-z0-9_]{1,30}$")
_STATUS = {
    "user_not_found": 404,
    "private_diary": 403,
    "scrape_blocked": 403,
    "rate_limited": 429,
    "timeout": 504,
    "scrape_failed": 502,
}


@router.get("/api/year-wrapped")
async def year_wrapped(
    request: Request,
    username: str = Query(""),
    year: int = Query(WRAPPED_YEAR),
):
    enforce_rate_limit(request, "year_wrapped", limit=8, window=60)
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
    try:
        payload = await asyncio.to_thread(get_year_wrapped, handle, year)
    except DiaryYearError as exc:
        return JSONResponse(
            status_code=_STATUS.get(exc.code, 502),
            content={
                "ok": False,
                "error_code": exc.code,
                "message": exc.message,
                "username": handle,
                "year": year,
                "evidence": exc.evidence,
            },
        )
    response = JSONResponse(content=payload)
    if payload.get("ok") and payload.get("entries") is not None:
        response.headers["Cache-Control"] = "public, s-maxage=300, stale-while-revalidate=3600"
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
