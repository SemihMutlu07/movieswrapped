from __future__ import annotations

import re
import time
from collections import OrderedDict

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse, Response

from app.services.poster_proxy import allowed_poster_src
from app.services.tmdb_client import pick_movie_result_id, search_person_with_fallback, tmdb_get
from app.security import enforce_rate_limit

router = APIRouter()

_PERSON_CACHE: OrderedDict[tuple[str, str], tuple[float, dict]] = OrderedDict()
_PERSON_CACHE_MAX = 4000
_PERSON_HIT_TTL_S = 86_400.0
_PERSON_MISS_TTL_S = 180.0


def _cache_get(key: tuple[str, str]) -> dict | None:
    entry = _PERSON_CACHE.get(key)
    if not entry:
        return None
    expires_at, payload = entry
    if time.monotonic() >= expires_at:
        _PERSON_CACHE.pop(key, None)
        return None
    _PERSON_CACHE.move_to_end(key)
    return payload


def _cache_set(key: tuple[str, str], payload: dict, ttl_s: float) -> None:
    _PERSON_CACHE[key] = (time.monotonic() + ttl_s, payload)
    _PERSON_CACHE.move_to_end(key)
    while len(_PERSON_CACHE) > _PERSON_CACHE_MAX:
        _PERSON_CACHE.popitem(last=False)


def _pick_person_with_photo(results: list[dict], role: str | None) -> dict:
    dept_map = {"director": "Directing", "actor": "Acting"}
    target_dept = dept_map.get((role or "").lower())
    if target_dept:
        for item in results:
            if item.get("known_for_department") == target_dept and item.get("profile_path"):
                return item
    for item in results:
        if item.get("profile_path"):
            return item
    if target_dept:
        for item in results:
            if item.get("known_for_department") == target_dept:
                return item
    return results[0]


@router.get("/api/tmdb/person/search")
async def search_tmdb_person(request: Request, name: str, role: str | None = None):
    """Search TMDB for a person and return their profile image URL (cached + fallback)."""
    enforce_rate_limit(request, "tmdb_search", limit=120, window=60)
    cleaned = (name or "").strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="Name parameter is required")

    role_key = (role or "").strip().lower()
    cache_key = (cleaned.casefold(), role_key)
    cached = _cache_get(cache_key)
    if cached is not None:
        headers = {"Cache-Control": "public, max-age=86400, stale-while-revalidate=604800"} if cached.get("found") else {"Cache-Control": "public, max-age=180"}
        return JSONResponse(content=cached, headers=headers)

    session = request.app.state.aiohttp_session
    role_literal = role_key if role_key in ("director", "actor") else None
    try:
        person_data = await search_person_with_fallback(session, cleaned, role=role_literal)  # type: ignore[arg-type]
        results = (person_data or {}).get("results") or []
        if not results:
            miss = {"found": False, "message": "No person found"}
            _cache_set(cache_key, miss, _PERSON_MISS_TTL_S)
            return JSONResponse(content=miss, headers={"Cache-Control": "public, max-age=180"})

        person = _pick_person_with_photo(results, role_literal)
        profile_path = person.get("profile_path")
        if profile_path:
            hit = {
                "found": True,
                "person_id": person.get("id"),
                "profile_path": profile_path,
                "name": person.get("name"),
                "known_for_department": person.get("known_for_department"),
                "url": f"https://image.tmdb.org/t/p/w300{profile_path}",
            }
            _cache_set(cache_key, hit, _PERSON_HIT_TTL_S)
            return JSONResponse(
                content=hit,
                headers={"Cache-Control": "public, max-age=86400, stale-while-revalidate=604800"},
            )
        no_img = {
            "found": False,
            "person_id": person.get("id"),
            "name": person.get("name"),
            "message": "No profile image available",
        }
        _cache_set(cache_key, no_img, _PERSON_MISS_TTL_S)
        return JSONResponse(content=no_img, headers={"Cache-Control": "public, max-age=180"})

    except Exception as exc:
        raise HTTPException(status_code=502, detail="TMDB lookup failed") from exc


@router.get("/api/tmdb/movie/search")
async def search_tmdb_movie(request: Request, title: str, year: int | None = None):
    """Search TMDB for a movie by title (and optional year) and return its poster image URL."""
    enforce_rate_limit(request, "tmdb_search", limit=60, window=60)
    if not title:
        raise HTTPException(status_code=400, detail="Title parameter is required")

    session = request.app.state.aiohttp_session
    try:
        # Ranking uses year; TMDB year= hides off-by-one hits (Split 2016/2017).
        movie_data = await tmdb_get(
            session, "search/movie", {"query": title, "include_adult": "false"}
        )
        results = movie_data.get("results", []) if movie_data else []

        if not results:
            return {"found": False, "message": "No movie found"}

        tmdb_id = pick_movie_result_id(results, year, title)
        movie = next((item for item in results if item.get("id") == tmdb_id), results[0])
        poster_path = movie.get("poster_path")
        if poster_path:
            return {
                "found": True,
                "movie_id": movie.get("id"),
                "title": movie.get("title"),
                "poster_path": poster_path,
                "url": f"https://image.tmdb.org/t/p/w300{poster_path}",
            }
        return {
            "found": False,
            "movie_id": movie.get("id"),
            "title": movie.get("title"),
            "message": "No poster image available",
        }

    except Exception as exc:
        raise HTTPException(status_code=502, detail="TMDB lookup failed") from exc


@router.get("/poster-proxy")
async def poster_proxy(request: Request, src: str):
    """Proxy a Letterboxd poster so the share PNG can include it."""
    enforce_rate_limit(request, "poster_proxy", limit=80, window=60)
    try:
        url = allowed_poster_src(src)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid poster URL") from exc
    session = request.app.state.aiohttp_session
    try:
        async with session.get(url) as resp:
            if resp.status != 200:
                raise HTTPException(status_code=404, detail="Image not found")
            data = await resp.read()
            if len(data) > 8 * 1024 * 1024:
                raise HTTPException(status_code=413, detail="Image is too large")
            media_type = resp.headers.get("Content-Type", "")
            if not media_type.startswith("image/"):
                raise HTTPException(status_code=502, detail="Upstream response was not an image")
            return Response(
                content=data,
                media_type=media_type,
                headers={
                    "Access-Control-Allow-Origin": "*",
                    "Cache-Control": "public, max-age=86400",
                },
            )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Poster proxy failed") from exc


@router.get("/tmdb-proxy/{path:path}")
async def tmdb_proxy(path: str, request: Request):
    """Proxy TMDB images to avoid CORS issues."""
    enforce_rate_limit(request, "tmdb_proxy", limit=120, window=60)
    if not re.fullmatch(r"t/p/(?:w\d+|h\d+|original)/[A-Za-z0-9._-]+", path):
        raise HTTPException(status_code=400, detail="Invalid TMDB image path")
    session = request.app.state.aiohttp_session
    try:
        async with session.get(f"https://image.tmdb.org/{path}") as resp:
            if resp.status != 200:
                raise HTTPException(status_code=404, detail="Image not found")
            if int(resp.headers.get("Content-Length", "0") or 0) > 10 * 1024 * 1024:
                raise HTTPException(status_code=413, detail="Image is too large")
            data = await resp.read()
            if len(data) > 10 * 1024 * 1024:
                raise HTTPException(status_code=413, detail="Image is too large")
            media_type = resp.headers.get("Content-Type", "")
            if not media_type.startswith("image/"):
                raise HTTPException(status_code=502, detail="Upstream response was not an image")
            return Response(
                content=data,
                media_type=media_type,
                headers={
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Methods": "GET, OPTIONS",
                    "Access-Control-Allow-Headers": "Content-Type, Range, Accept",
                    "Access-Control-Expose-Headers": "Content-Length, Content-Range",
                    "Cache-Control": "public, max-age=31536000, immutable",
                },
            )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail="TMDB image proxy failed") from exc


@router.options("/tmdb-proxy/{path:path}")
async def tmdb_proxy_options(path: str):
    """Handle CORS preflight for TMDB proxy."""
    return Response(
        status_code=204,
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Range, Accept",
            "Access-Control-Expose-Headers": "Content-Length, Content-Range",
        },
    )
