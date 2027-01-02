"""Tiny best-effort wrappers around the Supabase REST API (anon key only).

All three calls swallow errors (insert/upsert are no-ops, select returns [])
so a Supabase outage never breaks the request path or the dashboard. Callers
pre-trim rows. Auth headers are fixed once at client construction instead of
being merged into every individual request.
"""
from __future__ import annotations

import asyncio
import logging
import time
from typing import Any, Coroutine

import httpx

from app.config import settings

logger = logging.getLogger("letterboxd_wrapped.supabase_ops")


class SupabaseOpsError(RuntimeError):
    """A hard Supabase failure (auth, transport, HTTP status). Callers must abort."""


_background_tasks: set[asyncio.Task] = set()
_access_token: str | None = None
_access_token_expires_at = 0.0
_auth_lock = asyncio.Lock()
# Loading the CA bundle takes ~15 ms of CPU, and httpx does it for every new
# client. One wrap page makes several calls, so all clients share this one.
_ssl_context = httpx.create_ssl_context()


async def _auth_headers() -> dict[str, str]:
    global _access_token, _access_token_expires_at
    if not settings.supabase_enabled:
        raise RuntimeError("Supabase ops credentials are not configured")
    async with _auth_lock:
        if not _access_token or time.monotonic() >= _access_token_expires_at:
            async with httpx.AsyncClient(timeout=5.0, verify=_ssl_context) as client:
                response = await client.post(
                    f"{settings.supabase_url}/auth/v1/token",
                    params={"grant_type": "password"},
                    headers={"apikey": settings.supabase_anon_key},
                    json={"email": settings.supabase_ops_email, "password": settings.supabase_ops_password},
                )
                response.raise_for_status()
                payload = response.json()
                _access_token = payload["access_token"]
                _access_token_expires_at = time.monotonic() + max(30, int(payload.get("expires_in", 3600)) - 60)
    return {
        "apikey": settings.supabase_anon_key,
        "Authorization": f"Bearer {_access_token}",
    }


async def _client() -> httpx.AsyncClient:
    return httpx.AsyncClient(headers=await _auth_headers(), timeout=5.0, verify=_ssl_context)


def fire_and_forget(coro: Coroutine[Any, Any, Any]) -> None:
    """Schedule a best-effort coroutine without blocking the caller.

    Keeps a reference to the task so it isn't garbage-collected mid-flight
    (a documented asyncio pitfall). Falls back to a blocking run when there's
    no running event loop (e.g. called from a sync test).
    """
    try:
        task = asyncio.get_running_loop().create_task(coro)
    except RuntimeError:
        asyncio.run(coro)
        return
    _background_tasks.add(task)
    task.add_done_callback(_background_tasks.discard)


async def insert(table: str, row: dict[str, Any]) -> None:
    """Best-effort POST one row to `table`. No-op on any error."""
    try:
        async with await _client() as client:
            await client.post(
                f"{settings.supabase_url}/rest/v1/{table}",
                headers={"Prefer": "return=minimal"},
                json=row,
            )
    except Exception as exc:
        logger.warning("Failed to mirror row to %s: %s", table, exc)


async def select(table: str, params: dict[str, str]) -> list[dict[str, Any]]:
    """Best-effort GET rows from `table`. Returns [] on any error."""
    try:
        async with await _client() as client:
            resp = await client.get(f"{settings.supabase_url}/rest/v1/{table}", params=params)
            resp.raise_for_status()
            return resp.json()
    except Exception as exc:
        logger.warning("Failed to load rows from %s: %s", table, exc)
        return []


async def select_strict(table: str, params: dict[str, str]) -> list[dict[str, Any]] | None:
    """Like select, but None on an error, for callers that must not mistake a failure for no rows."""
    if not settings.supabase_enabled:
        return None
    try:
        async with await _client() as client:
            resp = await client.get(f"{settings.supabase_url}/rest/v1/{table}", params=params)
            resp.raise_for_status()
            return resp.json()
    except Exception as exc:
        logger.warning("Failed to load rows from %s: %s", table, exc)
        return None


async def upsert(table: str, row: dict[str, Any], *, on_conflict: str) -> bool:
    """Best-effort UPSERT one row to `table`. Returns False on any error."""
    try:
        async with await _client() as client:
            resp = await client.post(
                f"{settings.supabase_url}/rest/v1/{table}",
                headers={"Prefer": "resolution=merge-duplicates,return=minimal"},
                params={"on_conflict": on_conflict},
                json=row,
            )
            resp.raise_for_status()
            return True
    except Exception as exc:
        logger.warning("Failed to upsert row to %s: %s", table, exc)
        return False


async def insert_new(table: str, row: dict[str, Any], *, on_conflict: str) -> bool | None:
    """Insert one row unless it already exists. Unlike upsert, an existing row is kept as is.

    Returns True when inserted, False when a row with the same `on_conflict` key
    was already there, None when Supabase is off or the request failed.
    """
    if not settings.supabase_enabled:
        return None
    try:
        async with await _client() as client:
            resp = await client.post(
                f"{settings.supabase_url}/rest/v1/{table}",
                headers={"Prefer": "resolution=ignore-duplicates,return=representation"},
                params={"on_conflict": on_conflict},
                json=row,
            )
            resp.raise_for_status()
            return bool(resp.json())
    except Exception as exc:
        logger.warning("Failed to insert row into %s: %s", table, exc)
        return None


async def count(table: str, match: dict[str, str] | None = None) -> int | None:
    """Exact row count of `table` (only rows matching the PostgREST filters in `match`), or None when Supabase is off or the request failed."""
    if not settings.supabase_enabled:
        return None
    try:
        async with await _client() as client:
            resp = await client.get(
                f"{settings.supabase_url}/rest/v1/{table}",
                headers={"Prefer": "count=exact", "Range": "0-0"},
                params={"select": "id", **(match or {})},
            )
            resp.raise_for_status()
            return int(resp.headers.get("content-range", "").rsplit("/", 1)[-1])
    except Exception as exc:
        logger.warning("Failed to count rows in %s: %s", table, exc)
        return None


_last_update_error: str | None = None


def last_update_error() -> str | None:
    """Why the last update() returned False, or None after a success."""
    return _last_update_error


async def update(table: str, match: dict[str, str], values: dict[str, Any]) -> bool:
    """PATCH exactly one row matching `match` (PostgREST filters, e.g. {"id": "eq.5"}).

    True only when Supabase confirms exactly one updated row. A bare 2xx is not
    enough: PostgREST answers 2xx when the filter matched nothing. False on any
    error too, with the reason kept in ``last_update_error()``.
    """
    global _last_update_error
    _last_update_error = None
    if not settings.supabase_enabled:
        _last_update_error = "supabase is not configured"
        return False
    try:
        async with await _client() as client:
            resp = await client.patch(
                f"{settings.supabase_url}/rest/v1/{table}",
                headers={"Prefer": "return=representation"},
                params=match,
                json=values,
            )
            resp.raise_for_status()
            rows = resp.json()
            if isinstance(rows, list) and len(rows) == 1:
                return True
            _last_update_error = f"matched {len(rows) if isinstance(rows, list) else 0} row(s)"
            return False
    except Exception as exc:
        _last_update_error = f"{type(exc).__name__}: {exc}"
        logger.warning("Failed to update rows in %s: %s", table, exc)
        return False


async def update_one(table: str, match: dict[str, str], values: dict[str, Any]) -> bool:
    """PATCH exactly one row. True only when Supabase returned exactly that one row.

    A repair script must never touch two films with one call, so a filter that
    matches zero or several rows returns False. A missing login, a transport or
    auth failure, or an HTTP error raises ``SupabaseOpsError``: the caller must
    abort the run instead of reporting each row as a conflict.
    """
    if not settings.supabase_enabled:
        raise SupabaseOpsError("Supabase ops credentials are not set")
    try:
        client = await _client()
    except httpx.HTTPStatusError as exc:
        raise SupabaseOpsError(f"Supabase auth failed with HTTP {exc.response.status_code}") from exc
    except SupabaseOpsError:
        raise
    except Exception as exc:
        raise SupabaseOpsError(f"Supabase auth failed: {type(exc).__name__}") from exc
    try:
        async with client as active:
            resp = await active.patch(
                f"{settings.supabase_url}/rest/v1/{table}",
                headers={"Prefer": "return=representation"},
                params=match,
                json=values,
            )
    except httpx.HTTPStatusError as exc:
        raise SupabaseOpsError(f"Supabase answered HTTP {exc.response.status_code} for {table}") from exc
    except Exception as exc:
        raise SupabaseOpsError(f"Supabase request failed for {table}: {type(exc).__name__}") from exc
    if resp.status_code >= 400:
        raise SupabaseOpsError(f"Supabase answered HTTP {resp.status_code} for {table}")
    try:
        rows = resp.json()
    except ValueError as exc:
        raise SupabaseOpsError(f"Supabase sent a non-JSON reply for {table}") from exc
    if isinstance(rows, list) and len(rows) == 1:
        return True
    logger.warning(
        "update_one on %s matched %s rows for %s",
        table,
        len(rows) if isinstance(rows, list) else type(rows).__name__,
        match,
    )
    return False


# Tables the backend actually writes to via insert/upsert/select above.
# Migrations (backend/migrations/*.sql) are applied by hand in the Supabase
# dashboard, so nothing guarantees a given environment has all of them —
# this is a best-effort tripwire, not a migration runner.
EXPECTED_OPS_TABLES = (
    "ops_runs",
    "ops_watchlist_runs",
    "ops_date_night_runs",
    "ops_worker_events",
    "ops_workers",
    "ops_dashboard_settings",
    "ops_tasks",
    "scrape_result_cache",
    "year_requests",
    # Present after migration 014 is run by hand. The batch does not apply it.
    "films",
    "year_wrapped",
)


async def check_expected_schema() -> None:
    """Log a warning at startup if an expected ops table is missing from the
    Supabase schema. Best-effort only: never raises, so a Supabase outage or
    auth failure here must not block backend startup."""
    if not settings.supabase_enabled:
        return
    try:
        async with await _client() as client:
            resp = await client.get(f"{settings.supabase_url}/rest/v1/")
            resp.raise_for_status()
            known_tables = set(resp.json().get("definitions", {}).keys())
    except Exception as exc:
        logger.warning("Could not verify Supabase schema at startup: %s", exc)
        return
    missing = [t for t in EXPECTED_OPS_TABLES if t not in known_tables]
    if missing:
        if "ops_workers" in missing:
            logger.warning(
                "ops_workers table missing from Supabase (legacy desktop-worker table; unused in production).",
            )
        if "ops_tasks" in missing:
            logger.warning(
                "ops_tasks table missing from Supabase (legacy scrape queue; unused in production).",
            )
        if "scrape_result_cache" in missing:
            logger.warning(
                "scrape_result_cache missing from Supabase (legacy username cache; unused in production).",
            )
        logger.warning(
            "Supabase schema is missing expected ops table(s) %s — check that "
            "all backend/migrations/*.sql have been run against this project.",
            missing,
        )
    else:
        logger.info("Supabase ops schema check passed (%d tables present).", len(EXPECTED_OPS_TABLES))


async def delete_before(table: str, cutoff_iso: str) -> None:
    """Best-effort retention cleanup for backend-owned ops tables."""
    try:
        async with await _client() as client:
            response = await client.delete(
                f"{settings.supabase_url}/rest/v1/{table}", params={"created_at": f"lt.{cutoff_iso}"}
            )
            response.raise_for_status()
    except Exception as exc:
        logger.warning("Failed retention cleanup for %s: %s", table, exc)
