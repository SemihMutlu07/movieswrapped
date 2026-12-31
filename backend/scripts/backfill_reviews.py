"""Refresh ``reviews`` on stored year-wrapped payloads.

The diary scraper stores entries only. This command reads the public
Letterboxd reviews listing for each already-stored 2026 diary and adds the
bounded ``reviews`` field. Letterboxd answers datacenter IPs with a Cloudflare
challenge, so run it from a residential network. A blocked or empty listing
never removes entries or fails a stored diary.

    cd backend
    python -m scripts.backfill_reviews --year 2026
    python -m scripts.backfill_reviews --year 2026 --only semihmutsuz
    python -m scripts.backfill_reviews --year 2026 --store supabase
    python -m scripts.backfill_reviews --year 2026 --dry-run

Supabase writes use the backend ops login through ``app.supabase_ops`` and
only update the ``payload`` column of rows whose reviews changed.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from app.services.diary_year import store_root
from app.services.reviews import attach_reviews

USER_DELAY_SECONDS = 1.5
PAGE_DELAY_SECONDS = 0.25


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _atomic_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(path)


def _diary_paths(year: int) -> list[Path]:
    folder = store_root() / str(year)
    if not folder.is_dir():
        return []
    return [path for path in sorted(folder.glob("*.json")) if path.name != "index.json"]


def _changed_before(before: Optional[dict[str, Any]], payload: dict[str, Any]) -> bool:
    if not isinstance(before, dict):
        return True
    return before.get("reviews") != payload.get("reviews") or before.get("coverage") != payload.get("coverage")


def refresh_stored_files(
    year: int,
    *,
    only: Optional[str] = None,
    sleeper=time.sleep,
    fetch=None,
    dry_run: bool = False,
) -> dict[str, Any]:
    """Attach reviews to every stored diary. Keeps generated_at; no diary re-scrape."""
    from app.services.follower_refresh import chrome131_fetch

    fetch = fetch or chrome131_fetch
    report: dict[str, Any] = {"year": year, "wrote": [], "unchanged": [], "failed": []}
    for index, path in enumerate(_diary_paths(year)):
        try:
            original = path.read_text(encoding="utf-8")
            payload = json.loads(original)
        except (OSError, json.JSONDecodeError):
            report["failed"].append({"path": str(path), "error": "unreadable"})
            continue
        if not isinstance(payload, dict) or payload.get("source") != "diary_html":
            continue
        username = str(payload.get("username") or path.stem).strip().lower()
        if only and username != only:
            continue
        before = json.loads(json.dumps(payload))
        if index:
            sleeper(USER_DELAY_SECONDS)
        try:
            attach_reviews(payload, fetch=fetch, sleeper=sleeper, page_delay=PAGE_DELAY_SECONDS)
        except Exception as exc:  # defensive: attach_reviews avoids raising, keep the run alive
            report["failed"].append({"username": username, "error": type(exc).__name__})
            print(f"  kept  @{username}: {type(exc).__name__}")
            continue
        status = (payload.get("coverage") or {}).get("reviews_status")
        if status in ("blocked", "rate_limited", "not_found", "private", "error", "timeout"):
            report["failed"].append({"username": username, "status": status})
            print(f"  kept  @{username}: {status}")
            continue
        if not _changed_before(before, payload):
            report["unchanged"].append(username)
            print(f"  same  @{username}: {status}")
            continue
        if not dry_run:
            payload["generated_at"] = before.get("generated_at") or _now()
            payload["stored"] = True
            _atomic_json(path, payload)
        report["wrote"].append({
            "username": username,
            "reviews": len(payload.get("reviews") or []),
            "status": status,
            "dry_run": dry_run,
        })
        print(f"  wrote @{username}: reviews={len(payload.get('reviews') or [])} ({status})")
    return report


def refresh_supabase(
    year: int,
    *,
    only: Optional[str] = None,
    sleeper=time.sleep,
    fetch=None,
    dry_run: bool = False,
) -> dict[str, Any]:
    """Attach reviews to stored Supabase year_wrapped payloads and update changed rows."""
    from app import supabase_ops
    from app.config import settings
    from app.services.follower_refresh import chrome131_fetch
    from app.services.year_store import load_wraps_sync

    report: dict[str, Any] = {"year": year, "wrote": [], "unchanged": [], "failed": []}
    if not settings.supabase_enabled:
        report["failed"].append({"error": "supabase_disabled"})
        return report
    rows = load_wraps_sync(year)
    if rows is None:
        report["failed"].append({"error": "supabase_read_failed"})
        return report
    fetch = fetch or chrome131_fetch
    for index, (username, row) in enumerate(sorted(rows.items())):
        name = str(username).strip().lower()
        if only and name != only:
            continue
        payload = row.get("payload") if isinstance(row, dict) else None
        if not isinstance(payload, dict) or payload.get("source") != "diary_html":
            continue
        before = json.loads(json.dumps(payload))
        if index:
            sleeper(USER_DELAY_SECONDS)
        try:
            attach_reviews(payload, fetch=fetch, sleeper=sleeper, page_delay=PAGE_DELAY_SECONDS)
        except Exception as exc:
            report["failed"].append({"username": name, "error": type(exc).__name__})
            continue
        status = (payload.get("coverage") or {}).get("reviews_status")
        if status in ("blocked", "rate_limited", "not_found", "private", "error", "timeout"):
            report["failed"].append({"username": name, "status": status})
            print(f"  kept  @{name}: {status}")
            continue
        if not _changed_before(before, payload):
            report["unchanged"].append(name)
            continue
        if not dry_run:
            ok = asyncio.run(supabase_ops.update(
                "year_wrapped",
                {"username": f"eq.{name}", "year": f"eq.{int(year)}"},
                {"payload": payload},
            ))
            if not ok:
                report["failed"].append({"username": name, "error": "supabase_update_failed"})
                continue
        report["wrote"].append({
            "username": name,
            "reviews": len(payload.get("reviews") or []),
            "status": status,
            "dry_run": dry_run,
        })
        print(f"  wrote @{name}: reviews={len(payload.get('reviews') or [])} ({status})")
    return report


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Backfill public Letterboxd reviews into stored year-wrapped payloads.")
    parser.add_argument("--year", type=int, default=2026)
    parser.add_argument("--only", help="one Letterboxd username")
    parser.add_argument("--store", choices=("json", "supabase", "both"), default="json")
    parser.add_argument("--dry-run", action="store_true", help="fetch and report, write nothing")
    args = parser.parse_args(argv)
    only = args.only.strip().lstrip("@").lower() if args.only else None
    report: dict[str, Any] = {}
    if args.store in ("json", "both"):
        report["json"] = refresh_stored_files(args.year, only=only, dry_run=args.dry_run)
    if args.store in ("supabase", "both"):
        report["supabase"] = refresh_supabase(args.year, only=only, dry_run=args.dry_run)
    for name, part in report.items():
        print(
            f"{name}: wrote={len(part['wrote'])} unchanged={len(part['unchanged'])} "
            f"failed={len(part['failed'])}"
        )
    failed = sum(len(part["failed"]) for part in report.values())
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
