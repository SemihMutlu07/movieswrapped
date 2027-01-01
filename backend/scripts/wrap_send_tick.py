"""Opt-in laptop tick for guarded automatic 2026 wrap email sends.

Does not install or enable itself. Designed to run from a systemd user timer on
Semih's laptop alongside ``waitlist_tick.py`` (uses its own lock file so email
sends never block diary scraping).

Safety guards enforced on every tick before a single email goes out:
1. Refuses to run on Render (``RENDER=true``).
2. Hard sunset after ``2027-02-01T00:00:00Z`` so a forgotten timer stops cleanly.
3. Exits quietly when offline or when another send holds ``2026-send.lock``.
4. Permanent manual-reset latch if any prior run hit ``sent_status_not_saved``
   (email sent, DB update failed — prevents double-send loops).
5. 6-hour cooldown after systemic stops (Resend quota, 5 failures in a row,
   unreadable suppression/waitlist/wraps, closed ``/year`` page, or bounce pause).
6. Pre-send Resend health circuit breaker: inspects the last 100 Resend emails
   and halts if bounces >= 4 (>= 4.0% threshold) or complaints >= 1. Fails
   closed when Resend cannot be read.
7. Inherits ``send_year_wraps`` fail-closed guards: live ``/year == 200``,
   full-access suppression list read, idempotency keys, and 0-film payload guard.
8. Per-tick blast-radius cap (``--limit 250`` by default).

    cd backend
    python -m scripts.wrap_send_tick --dry-run
    python -m scripts.wrap_send_tick
"""
from __future__ import annotations

import argparse
import asyncio
import fcntl
import json
import os
import socket
import sys
from collections import Counter
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable, Iterator, Optional

import httpx

from app.config import settings
from app.services import mailer
from app.services.diary_year import store_root
from scripts import send_year_wraps

YEAR = 2026
DEFAULT_LIMIT = 250
COOLDOWN = timedelta(hours=6)
SUNSET_UTC = datetime(2027, 2, 1, 0, 0, 0, tzinfo=timezone.utc)
MAX_RECENT_BOUNCES = 4       # 4% of last 100 emails (Resend pause threshold)
MAX_RECENT_COMPLAINTS = 1    # Stop immediately on any spam complaint
RESEND_RECENT_LIMIT = 100

OnlineFn = Callable[[], bool]
Clock = Callable[[], datetime]
HealthCheckFn = Callable[[], Optional[dict[str, int]]]
SiteOpenFn = Callable[[], Optional[bool]]
SendRunner = Callable[[bool, int], Counter]


def state_dir() -> Path:
    return store_root() / "_batch"


def lock_path() -> Path:
    return state_dir() / f"{YEAR}-send.lock"


def status_path() -> Path:
    return state_dir() / f"{YEAR}-send-tick.json"


def default_online() -> bool:
    try:
        with socket.create_connection(("1.1.1.1", 443), timeout=3):
            return True
    except OSError:
        return False


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _stamp(moment: datetime) -> str:
    return moment.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _parse_stamp(value: Any) -> Optional[datetime]:
    if not isinstance(value, str) or not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def _load_status(path: Path) -> dict[str, Any]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    return data if isinstance(data, dict) else {}


def _write_status(path: Path, body: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(body, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    tmp.replace(path)


@contextmanager
def exclusive_lock(path: Path) -> Iterator[bool]:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(path, os.O_CREAT | os.O_RDWR, 0o600)
    try:
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            yield False
            return
        try:
            yield True
        finally:
            fcntl.flock(fd, fcntl.LOCK_UN)
    finally:
        os.close(fd)


def default_resend_health() -> Optional[dict[str, int]]:
    """Inspect recent Resend email events. Returns None when Resend cannot be read."""
    key = settings.resend_api_key.strip()
    if not key:
        return None
    try:
        resp = httpx.get(
            f"{mailer.RESEND_URL}?limit={RESEND_RECENT_LIMIT}",
            headers={"Authorization": f"Bearer {key}", "User-Agent": "movieswrapped-ops"},
            timeout=15.0,
        )
        if resp.status_code != 200:
            return None
        items = resp.json().get("data")
        if not isinstance(items, list):
            return None
    except (httpx.HTTPError, ValueError, AttributeError):
        return None
    counts = Counter(str(item.get("last_event") or "unknown") for item in items if isinstance(item, dict))
    return {
        "checked": len(items),
        "delivered": int(counts.get("delivered", 0)),
        "bounced": int(counts.get("bounced", 0)),
        "complained": int(counts.get("complained", 0)),
    }


def default_site_open() -> Optional[bool]:
    return asyncio.run(send_year_wraps.wrap_page_open())


def default_send_runner(dry_run: bool, limit: int) -> Counter:
    return asyncio.run(send_year_wraps.run(send=not dry_run, limit=limit, nowrap_emails=True))


def cooldown_active(status: dict[str, Any], now: datetime) -> bool:
    until = _parse_stamp(status.get("blocked_until"))
    return until is not None and now < until


def health_tripped(health: dict[str, int]) -> Optional[str]:
    if int(health.get("complained", 0)) >= MAX_RECENT_COMPLAINTS:
        return "complaint_pause"
    if int(health.get("bounced", 0)) >= MAX_RECENT_BOUNCES:
        return "bounce_pause"
    return None


def systemic_stop_reason(tally: Counter) -> Optional[str]:
    if tally.get("sent_status_not_saved"):
        return "sent_status_not_saved"
    if tally.get("stopped_quota"):
        return "stopped_quota"
    if tally.get("stopped_failures"):
        return "stopped_failures"
    if tally.get("suppression_read_failed"):
        return "suppression_read_failed"
    if tally.get("wrap_read_failed"):
        return "wrap_read_failed"
    if tally.get("waitlist_read_failed"):
        return "waitlist_read_failed"
    return None


def run_tick(
    *,
    dry_run: bool = False,
    limit: int = DEFAULT_LIMIT,
    online: Optional[OnlineFn] = None,
    clock: Optional[Clock] = None,
    health_check: Optional[HealthCheckFn] = None,
    site_open: Optional[SiteOpenFn] = None,
    runner: Optional[SendRunner] = None,
    lock_file: Optional[Path] = None,
    status_file: Optional[Path] = None,
) -> int:
    if os.getenv("RENDER", "").lower() == "true":
        print(json.dumps({"ok": False, "code": "laptop_only", "message": "wrap_send_tick runs on the laptop only"}))
        return 2
    if limit < 1:
        print("wrap send tick: --limit must be at least 1", file=sys.stderr)
        return 2

    online = online or default_online
    clock = clock or _now
    health_check = health_check or default_resend_health
    site_open = site_open or default_site_open
    runner = runner or default_send_runner
    lock_file = lock_file or lock_path()
    status_file = status_file or status_path()

    now = clock()
    if now >= SUNSET_UTC:
        print("wrap send tick: sunset reached, exiting quietly", flush=True)
        return 0

    if not online():
        return 0

    with exclusive_lock(lock_file) as held:
        if not held:
            print("wrap send tick: another send holds the lock, skipping", flush=True)
            return 0

        prev = _load_status(status_file)
        if prev.get("manual_reset_required"):
            print(
                "wrap send tick: STOPPED (manual_reset_required from earlier sent_status_not_saved). "
                "Inspect the row before clearing the status file.",
                file=sys.stderr,
                flush=True,
            )
            return 1

        if not dry_run and cooldown_active(prev, now):
            print(f"wrap send tick: cooling down until {prev.get('blocked_until')}", flush=True)
            return 0

        if not settings.supabase_enabled or (not dry_run and not settings.mail_enabled):
            print("wrap send tick: missing Supabase or Resend credentials", file=sys.stderr)
            return 2

        if not dry_run and site_open() is not True:
            body = {
                "year": YEAR,
                "finished_at": _stamp(now),
                "exit": 3,
                "reason": "site_closed",
                "blocked_until": _stamp(now + COOLDOWN),
            }
            _write_status(status_file, body)
            print("wrap send tick: /year is not open (HTTP != 200); cooling down 6h", file=sys.stderr)
            return 3

        health = health_check()
        if health is None:
            print("wrap send tick: Resend recent-emails health check failed; aborting", file=sys.stderr)
            if not dry_run:
                _write_status(status_file, {
                    "year": YEAR,
                    "finished_at": _stamp(now),
                    "exit": 1,
                    "reason": "resend_health_unreadable",
                    "blocked_until": _stamp(now + COOLDOWN),
                })
            return 1

        tripped = health_tripped(health)
        if tripped:
            print(
                f"wrap send tick: STOPPED ({tripped}: bounced={health.get('bounced')}, "
                f"complained={health.get('complained')} in last {health.get('checked')})",
                file=sys.stderr,
            )
            if not dry_run:
                _write_status(status_file, {
                    "year": YEAR,
                    "finished_at": _stamp(now),
                    "exit": 1,
                    "reason": tripped,
                    "health": health,
                    "blocked_until": _stamp(now + COOLDOWN),
                })
            return 1

        tally = runner(dry_run, limit)
        stop_reason = systemic_stop_reason(tally)
        exit_code = 1 if stop_reason else 0

        if dry_run:
            return exit_code

        body: dict[str, Any] = {
            "year": YEAR,
            "finished_at": _stamp(now),
            "exit": exit_code,
            "limit": limit,
            "health": health,
            "sent": int(tally.get("sent", 0)),
            "sent_nowrap": int(tally.get("sent_nowrap", 0)),
            "failed": int(tally.get("failed", 0)),
            "no_wrap": int(tally.get("no_wrap", 0)),
            "suppressed": int(tally.get("suppressed", 0)),
        }
        if stop_reason == "sent_status_not_saved":
            body["reason"] = stop_reason
            body["manual_reset_required"] = True
        elif stop_reason:
            body["reason"] = stop_reason
            body["blocked_until"] = _stamp(now + COOLDOWN)
        _write_status(status_file, body)
        return exit_code


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Guarded laptop tick for 2026 wrap emails.")
    parser.add_argument("--dry-run", action="store_true", help="Run health checks and dry-run only.")
    parser.add_argument("--limit", type=int, default=DEFAULT_LIMIT, help=f"Max emails per tick (default {DEFAULT_LIMIT}).")
    args = parser.parse_args(argv)
    return run_tick(dry_run=args.dry_run, limit=args.limit)


if __name__ == "__main__":
    raise SystemExit(main())
