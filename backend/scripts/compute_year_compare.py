"""Precompute the ``compare`` block for a year of stored wraps.

DEFAULT IS DRY-RUN: it prints counts, bytes read, and timing and writes nothing.
Pass --commit to store each pool user's compare in ``year_wrapped.stats.compare``
with one PATCH per row (username + year + generated_at guard).

    cd backend
    python -m scripts.compute_year_compare --year 2026
    python -m scripts.compute_year_compare --year 2026 --commit

Pool: ``year_wrapped`` rows for ``--year`` with ``status = 'ok'`` and a
non-empty ``payload.entries``. The requesting user is excluded from the pool
when their block is computed. When the pool has fewer than 100 other people,
the stored block is ``null``.

Writes only the ``stats`` column, filtered by ``generated_at``: a row the
running batch rescrapes between the snapshot read and its PATCH is refused
(no matched row), never reverted to the old snapshot. Failed or zero-row
PATCHes are retried with backoff, reported, and the run exits non-zero so the
operator reruns it.

Rescrapes: ``apply_wrap_result`` keeps compare only when the entries and
ratings are unchanged and the row stays ok; a changed diary drops it. Run this
script again after a batch or rescrape.

This command reads the whole year once (dry run included) and does not touch
the Dec 31 mail drop. --commit refuses to write when the read failed.
"""
from __future__ import annotations

import argparse
import asyncio
import copy
import json
import sys
import time
from pathlib import Path
from typing import Any, Iterable, Optional

from app.services.year_compare import COMPARE_YEAR, plan_compares
from app.services.year_store import servable_payload

PAGE_SIZE = 200
READ_COLUMNS = "username,year,status,stats,payload,generated_at"


def _row_username(row: dict[str, Any]) -> str:
    payload = row.get("payload") if isinstance(row.get("payload"), dict) else {}
    return str(row.get("username") or payload.get("username") or "").strip().lower()


def apply_compare_to_row(row: dict[str, Any], compare: Optional[dict[str, Any]]) -> dict[str, Any]:
    """Copy ``compare`` onto the stats column only; payload is never rewritten."""
    updated = copy.deepcopy(row)
    stats = updated.get("stats") if isinstance(updated.get("stats"), dict) else {}
    stats = copy.deepcopy(stats)
    stats["compare"] = copy.deepcopy(compare)
    updated["stats"] = stats
    return updated


def rows_bytes(rows: Iterable[dict[str, Any]]) -> int:
    """Size of the row JSON read from Supabase (compact UTF-8 bytes)."""
    return sum(
        len(json.dumps(row, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
        for row in rows
    )


async def load_year_rows(year: int, page_size: int = PAGE_SIZE) -> tuple[Optional[list[dict[str, Any]]], int]:
    """Every year_wrapped row for ``year`` plus the bytes read. None when any page failed."""
    from app.config import settings

    if not settings.supabase_enabled:
        return None, 0
    from app import supabase_ops

    rows: list[dict[str, Any]] = []
    read_bytes = 0
    offset = 0
    while True:
        page = await supabase_ops.select_strict("year_wrapped", {
            "select": READ_COLUMNS,
            "year": f"eq.{int(year)}",
            "order": "username.asc",
            "limit": str(page_size),
            "offset": str(offset),
        })
        if page is None:
            return None, read_bytes
        read_bytes += len(json.dumps(page, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
        rows.extend(page)
        if len(page) < page_size:
            return rows, read_bytes
        offset += page_size


RETRY_DELAYS = (0.05, 0.1, 0.25)


async def commit_compares(
    year: int,
    rows: list[dict[str, Any]],
    comparisons: dict[str, Optional[dict[str, Any]]],
    *,
    retry_delays: tuple[float, ...] = RETRY_DELAYS,
) -> int:
    """PATCH only the stats column, one row per pool user, with a generated_at guard.

    Retries failed or zero-row writes with backoff, continues through the
    cohort, prints each failure without usernames, and returns -1 when any
    row failed.
    """
    from app import supabase_ops

    by_name: dict[str, dict[str, Any]] = {}
    for row in rows:
        if not isinstance(row, dict):
            continue
        name = _row_username(row)
        if name and name not in by_name:
            by_name[name] = row

    written = 0
    failed = 0
    attempted = 0
    for username in sorted(comparisons):
        row = by_name.get(username)
        if row is None:
            continue
        attempted += 1
        updated = apply_compare_to_row(row, comparisons[username])
        match = {"username": f"eq.{username}", "year": f"eq.{int(year)}"}
        generated_at = row.get("generated_at")
        if isinstance(generated_at, str) and generated_at.strip():
            match["generated_at"] = f"eq.{generated_at.strip()}"
        ok = False
        error = "zero rows matched or write failed"
        for attempt in range(len(retry_delays) + 1):
            try:
                ok = bool(
                    await supabase_ops.update(
                        "year_wrapped",
                        match,
                        {"stats": updated["stats"]},
                    )
                )
                if ok:
                    break
                error = supabase_ops.last_update_error() or "zero rows matched or write failed"
            except Exception as exc:  # pragma: no cover - defensive print path
                error = f"{type(exc).__name__}: {exc}"
            if attempt < len(retry_delays):
                await asyncio.sleep(retry_delays[attempt])
        if ok:
            written += 1
        else:
            failed += 1
            print(f"year_wrapped update failed at row {attempted}: {error}", flush=True)
    if failed:
        print(f"failed {failed} of {attempted} row(s), wrote {written}", flush=True)
        return -1
    return written


def format_summary(result: dict[str, Any], year: int, *, commit: bool) -> str:
    lines = [
        f"year {year}",
        f"rows {result['rows']}",
        f"pool {result['pool_size']}",
        f"compared {result['compared']}",
        f"null {result['null']}",
        f"updates {result['updates']}",
        f"bytes_read {result['read_bytes']}",
        f"load_seconds {result['load_seconds']:.2f}",
        f"compute_seconds {result['compute_seconds']:.2f}",
    ]
    lines.append("commit: writing compare" if commit else "dry-run: nothing written")
    return "\n".join(lines)


def rows_from_dir(directory: Path) -> list[dict[str, Any]]:
    rows = []
    for path in sorted(directory.glob("*.json")):
        if path.name == "index.json":
            continue
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if not isinstance(payload, dict):
            continue
        rows.append({
            "username": str(payload.get("username") or path.stem).strip().lower(),
            "year": payload.get("year"),
            "status": "ok" if servable_payload(payload) else "empty",
            "payload": payload,
            "stats": payload.get("stats") if isinstance(payload.get("stats"), dict) else {},
        })
    return rows


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Precompute the year wrap compare block. Dry-run unless --commit.")
    parser.add_argument("--year", type=int, default=COMPARE_YEAR)
    parser.add_argument("--from-dir", default=None, help="Read prepared JSON files instead of Supabase year_wrapped.")
    parser.add_argument("--dry-run", action="store_true", help="Print the summary and write nothing (the default).")
    parser.add_argument("--commit", action="store_true", help="Write compare onto year_wrapped. Default is a dry run.")
    args = parser.parse_args(argv)
    if args.commit and args.dry_run:
        print("pass either --commit or --dry-run, not both", flush=True)
        return 2
    commit = bool(args.commit)

    load_started = time.perf_counter()
    if args.from_dir:
        rows = rows_from_dir(Path(args.from_dir))
        read_bytes = rows_bytes(rows)
    else:
        rows, read_bytes = asyncio.run(load_year_rows(args.year))
        if rows is None:
            print("could not read year_wrapped", flush=True)
            return 2
    load_seconds = time.perf_counter() - load_started

    compute_started = time.perf_counter()
    pool_size, comparisons = plan_compares(rows, args.year)
    compute_seconds = time.perf_counter() - compute_started
    compared = sum(1 for value in comparisons.values() if value is not None)
    result = {
        "rows": len(rows),
        "pool_size": pool_size,
        "compared": compared,
        "null": len(comparisons) - compared,
        "updates": len(comparisons),
        "read_bytes": read_bytes,
        "load_seconds": load_seconds,
        "compute_seconds": compute_seconds,
    }
    print(format_summary(result, args.year, commit=commit), flush=True)
    if not commit:
        return 0

    if args.from_dir:
        print("refusing to write: --from-dir is a local dry-run source", flush=True)
        return 2

    from app.config import settings

    if not settings.supabase_enabled:
        print("refusing to write: Supabase ops credentials are not set", flush=True)
        return 2

    written = asyncio.run(commit_compares(args.year, rows, comparisons))
    if written < 0:
        print("commit incomplete: rerun the script after the failure clears", flush=True)
        return 1
    print(f"wrote compare on {written} row(s)", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
