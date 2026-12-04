"""Process-local abuse controls for the single-instance deployment."""
from __future__ import annotations

import os
import time
from collections import defaultdict, deque
from fastapi import HTTPException, Request

_events: dict[tuple[str, str], deque[float]] = defaultdict(deque)


def trusted_proxy_hops() -> int:
    """How many proxies in front of us append to X-Forwarded-For.

    On Render the socket peer is Render's proxy, so every visitor shares one
    address. Render appends the real client address to the right end of
    X-Forwarded-For and keeps whatever the client sent on the left, so only
    entries counted from the right can be trusted. Render sets RENDER=true;
    TRUSTED_PROXY_HOPS overrides. Elsewhere (local, tests) the header is
    client-controlled and ignored.
    """
    raw = os.environ.get("TRUSTED_PROXY_HOPS", "").strip()
    if raw.isdigit():
        return int(raw)
    return 1 if os.environ.get("RENDER", "").lower() == "true" else 0


def client_key(request: Request) -> str:
    hops = trusted_proxy_hops()
    if hops:
        forwarded = [part.strip() for part in request.headers.get("x-forwarded-for", "").split(",")]
        forwarded = [part for part in forwarded if part]
        if len(forwarded) >= hops:
            return forwarded[-hops]
    return request.client.host if request.client else "unknown"


def enforce_rate_limit(request: Request, bucket: str, *, limit: int, window: int) -> None:
    now = time.monotonic()
    events = _events[(bucket, client_key(request))]
    while events and events[0] <= now - window:
        events.popleft()
    if len(events) >= limit:
        retry_after = max(1, int(window - (now - events[0])))
        raise HTTPException(status_code=429, headers={"Retry-After": str(retry_after)}, detail={
            "error_code": "rate_limited", "message": "Too many requests. Please try again later."
        })
    events.append(now)


def reset_rate_limits() -> None:
    _events.clear()
