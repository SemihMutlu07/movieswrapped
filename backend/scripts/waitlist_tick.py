"""Opt-in laptop tick for new 2026 waitlist wraps. Does not install itself.

Letterboxd challenges datacenter IPs. Run this from the home laptop only.
Each tick takes the same lock as ``batch_year``, exits quietly if offline or
if a manual batch is already running, skips for 6 hours after a blocked stop,
then runs the same catch-up command as a manual laptop run:

    cd backend
    python -m scripts.waitlist_tick --dry-run
    python -m scripts.waitlist_tick

That command is ``batch_year --include-waitlist --year 2026 --store both
--missing-only``. Saved ``ok``, ``empty``, and ``private`` wraps stay untouched.

A manual ``batch_year`` run takes the same lock. If a tick is already running,
the manual command exits and asks you to wait or stop the timer first:
``systemctl --user stop waitlist-tick.timer``.

Sample systemd user units live in ``docs/laptop/``. Copy them by hand after
editing the paths. Nothing in this repo enables the timer.
"""
from __future__ import annotations

import argparse
import asyncio
import fcntl
import json
import os
import socket
import sys
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable, Iterator, Optional

from app import supabase_ops
from app.services import batch_year as batch_year_mod
from app.services.batch_year import batch_lock_path, run_batch, store_root
from app.services.diary_year import DiaryYearError

YEAR = 2026
COOLDOWN = timedelta(hours=6)
BATCH_FLAGS = ("--include-waitlist", "--year", "2026", "--store", "both", "--missing-only")
RETRY_STATUSES = frozenset(batch_year_mod.RETRY_STATUSES)
FULL_WRAP_COLUMNS = (
    "username,year,status,payload,stats,entry_count,source,reason,last_error,generated_at"
)

OnlineFn = Callable[[], bool]
Runner = Callable[[bool], dict[str, Any]]
Clock = Callable[[], datetime]


def tick_dir() -> Path:
    return store_root() / "_batch"


def lock_path() -> Path:
    return batch_lock_path(YEAR)


def status_path() -> Path:
    return tick_dir() / f"{YEAR}-tick.json"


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


def _count(value: Any) -> int:
    if isinstance(value, list):
        return len(value)
    if isinstance(value, int):
        return value
    return 0


def counts_only(result: dict[str, Any], *, exit_code: int, blocked_until: Optional[str]) -> dict[str, Any]:
    """Status file holds counts only. Usernames stay in the batch report."""
    body = {
        "year": YEAR,
        "finished_at": _stamp(_now()),
        "exit": exit_code,
        "dry_run": bool(result.get("dry_run")),
        "stopped": bool(result.get("stopped")),
        "targets": _count(result.get("targets")),
        "rows": _count(result.get("rows")),
        "not_attempted": _count(result.get("not_attempted")),
        "held_back": _count(result.get("held_back")),
        "failed": _count(result.get("failed") if "failed" in result else [
            row for row in (result.get("rows") or []) if isinstance(row, dict) and row.get("status") in ("scrape_blocked", "partial")
        ]),
        "supabase_errors": _count(result.get("supabase_errors")),
        "poster_blocked": bool((result.get("enrich") or {}).get("poster_blocked")),
    }
    if blocked_until:
        body["blocked_until"] = blocked_until
    return body


def blocked_stop(result: dict[str, Any]) -> bool:
    return bool(result.get("stopped") or (result.get("enrich") or {}).get("poster_blocked"))


def cooldown_active(status: dict[str, Any], now: datetime) -> bool:
    until = _parse_stamp(status.get("blocked_until"))
    return until is not None and now < until


@contextmanager
def exclusive_lock(path: Path) -> Iterator[bool]:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(path, os.O_CREAT | os.O_RDWR, 0o644)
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


async def load_wraps_retention_safe(year: int) -> Optional[dict[str, dict[str, Any]]]:
    """Two-stage wrap map loader for --missing-only runs.

    Avoids PostgREST statement timeouts from ``select=*&limit=1000`` on 2,300+
    full JSONB diaries: fetches lightweight ``username,year,status`` for every
    row, then fetches full columns in chunks of 40 only for retryable statuses
    so ``apply_wrap_result`` preserves existing good payloads.
    """
    found: dict[str, dict[str, Any]] = {}
    retry_names: list[str] = []
    offset = 0
    while True:
        page = await supabase_ops.select_strict("year_wrapped", {
            "select": "username,year,status",
            "year": f"eq.{int(year)}",
            "order": "username.asc",
            "limit": "1000",
            "offset": str(offset),
        })
        if page is None:
            return None
        for row in page:
            name = str(row.get("username") or "")
            if not name:
                continue
            found[name] = row
            if str(row.get("status") or "") in RETRY_STATUSES:
                retry_names.append(name)
        if len(page) < 1000:
            break
        offset += 1000

    for start in range(0, len(retry_names), 40):
        chunk = retry_names[start:start + 40]
        filt = "in.(" + ",".join('"' + n.replace('"', "") + '"' for n in chunk) + ")"
        off = 0
        while True:
            page = await supabase_ops.select_strict("year_wrapped", {
                "select": FULL_WRAP_COLUMNS,
                "year": f"eq.{int(year)}",
                "username": filt,
                "order": "username.asc",
                "limit": "1000",
                "offset": str(off),
            })
            if page is None:
                return None
            for row in page:
                name = str(row.get("username") or "")
                if name:
                    found[name] = row
            if len(page) < 1000:
                break
            off += 1000
    return found


def default_run(dry_run: bool) -> dict[str, Any]:
    prev_loader = batch_year_mod.load_wraps_sync
    batch_year_mod.load_wraps_sync = lambda year: asyncio.run(load_wraps_retention_safe(year))
    try:
        result = run_batch(
            seeds=[],
            users=[],
            year=YEAR,
            include_waitlist=True,
            missing_only=True,
            dry_run=dry_run,
            store="both",
            activity_fallback=False,
            force=False,
        )
    finally:
        batch_year_mod.load_wraps_sync = prev_loader
    if not result.get("dry_run"):
        from app.services.verify_posters import check_after_batch

        result = dict(result)
        result["poster_check_ok"] = check_after_batch(result, year=YEAR, store="both")
    return result


def exit_code_for(result: dict[str, Any]) -> int:
    if result.get("dry_run"):
        return 0
    if result.get("poster_check_ok") is False:
        return 1
    bad = (
        any(isinstance(row, dict) and row.get("status") in ("scrape_blocked", "partial") for row in (result.get("rows") or []))
        or bool(result.get("supabase_errors"))
        or bool(result.get("stopped"))
        or bool(result.get("held_back"))
        or bool(result.get("follower_errors"))
        or bool((result.get("enrich") or {}).get("poster_blocked"))
    )
    return 1 if bad else 0


def run_tick(
    *,
    dry_run: bool = False,
    online: Optional[OnlineFn] = None,
    runner: Optional[Runner] = None,
    clock: Optional[Clock] = None,
    lock_file: Optional[Path] = None,
    status_file: Optional[Path] = None,
) -> int:
    if os.getenv("RENDER", "").lower() == "true":
        print(json.dumps({"ok": False, "code": "laptop_only", "message": "waitlist_tick runs on the home laptop only"}))
        return 2
    online = online or default_online
    runner = runner or default_run
    clock = clock or _now
    lock_file = lock_file or lock_path()
    status_file = status_file or status_path()

    if not online():
        return 0

    with exclusive_lock(lock_file) as held:
        if not held:
            return 0
        now = clock()
        status = _load_status(status_file)
        if cooldown_active(status, now):
            print(f"waitlist tick: cooling down until {status.get('blocked_until')}", flush=True)
            return 0
        try:
            result = runner(dry_run)
        except DiaryYearError as exc:
            print(json.dumps({"ok": False, "code": exc.code, "message": exc.message}, ensure_ascii=False, indent=2))
            return 2
        code = exit_code_for(result)
        if dry_run:
            return code
        blocked_until = _stamp(now + COOLDOWN) if blocked_stop(result) else None
        body = counts_only(result, exit_code=code, blocked_until=blocked_until)
        body["finished_at"] = _stamp(now)
        _write_status(status_file, body)
        return code


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Laptop tick: fetch missing 2026 waitlist wraps.")
    parser.add_argument("--dry-run", action="store_true", help="Print batch counts. Writes nothing.")
    args = parser.parse_args(argv)
    return run_tick(dry_run=args.dry_run)


if __name__ == "__main__":
    sys.exit(main())
