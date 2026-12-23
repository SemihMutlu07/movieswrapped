"""Replace every non-Letterboxd film poster in the public ``films`` table.

An older merge labelled some TMDB poster URLs as ``letterboxd`` and stopped
real Letterboxd posters from winning. This command reads the public ``films``
table, picks every row whose ``poster_url`` is not on ltrbxd.com, fetches the
Letterboxd film page for that slug from this residential machine, and writes a
plan file. Nothing is written to Supabase without ``--commit``.

    cd backend
    python -m scripts.fix_posters --plan /tmp/mwmap/poster-plan.json

    python -m scripts.fix_posters --plan /tmp/mwmap/poster-plan.json --commit

    python -m scripts.fix_posters --plan /tmp/mwmap/poster-plan.json --rollback

Default mode is a dry run. It reads films with the public anon key (line 1 of
``--env-file`` is the project URL, line 2 the anon key; environment variables
or ``app.config`` are used when no file is given). ``--commit`` and
``--rollback`` use the backend ops login through ``app.supabase_ops`` and
update exactly one films row per call. ``--commit`` never runs by itself.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Optional

import httpx

from app.services.letterboxd_posters import (
    LetterboxdBlocked,
    PosterResolver,
    is_letterboxd_poster_url,
)

FILMS_COLUMNS = "slug,poster_url,poster_source"
PAGE_SIZE = 1000
TARGET_SOURCE = "letterboxd"
DEFAULT_PLAN_NAME = "poster-plan.json"
DEFAULT_DELAY = 1.0
VERIFY_TIMEOUT_SECONDS = 15
VERIFY_DELAY_SECONDS = 0.2


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class PosterPlanError(Exception):
    """The run cannot continue safely. The message says why."""


def _read_env_file(path: Path) -> tuple[str, str]:
    lines = [line.strip() for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    if len(lines) < 2:
        raise PosterPlanError(f"{path}: expected the project URL on line 1 and the anon key on line 2")
    return lines[0], lines[1]


def public_credentials(env_file: Optional[str] = None) -> tuple[str, str]:
    """Read-only Supabase URL and anon key for the films table."""
    if env_file:
        return _read_env_file(Path(env_file))
    import os

    url = os.getenv("SUPABASE_URL", "").strip()
    key = os.getenv("SUPABASE_ANON_KEY", "").strip()
    if url and key:
        return url, key
    from app.config import settings

    if settings.supabase_enabled:
        return settings.supabase_url, settings.supabase_anon_key
    raise PosterPlanError("no Supabase URL and anon key: pass --env-file or set SUPABASE_URL and SUPABASE_ANON_KEY")


def read_films(url: str, key: str, *, limit: Optional[int] = None) -> list[dict[str, Any]]:
    """Every films row, read-only with the public anon key."""
    rows: list[dict[str, Any]] = []
    headers = {"apikey": key, "Authorization": f"Bearer {key}"}
    base = url.rstrip("/") + "/rest/v1/films"
    offset = 0
    with httpx.Client(timeout=30.0, headers=headers) as client:
        while True:
            response = client.get(base, params={
                "select": FILMS_COLUMNS,
                "order": "slug.asc",
                "limit": str(PAGE_SIZE),
                "offset": str(offset),
            })
            response.raise_for_status()
            page = response.json()
            if not isinstance(page, list):
                raise PosterPlanError("films read did not return a list")
            rows.extend(page)
            if limit is not None and len(rows) >= limit:
                return rows[:limit]
            if len(page) < PAGE_SIZE:
                return rows
            offset += PAGE_SIZE


def select_targets(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Films whose poster is not a ltrbxd.com URL, so cannot be a Letterboxd poster."""
    targets: list[dict[str, Any]] = []
    for row in rows:
        slug = str(row.get("slug") or "").strip()
        if not slug:
            continue
        url = row.get("poster_url")
        if is_letterboxd_poster_url(url):
            continue
        targets.append({
            "slug": slug,
            "old_url": url.strip() if isinstance(url, str) and url.strip() else None,
            "old_source": row.get("poster_source"),
        })
    return sorted(targets, key=lambda item: item["slug"])


def verify_poster_url(url: str) -> tuple[int, Optional[str]]:
    """HTTP status and content type for one poster URL."""
    try:
        with httpx.Client(timeout=VERIFY_TIMEOUT_SECONDS, follow_redirects=True) as client:
            response = client.get(url, headers={"Accept": "image/*"})
            return int(response.status_code), response.headers.get("content-type")
    except Exception:
        return 0, None


def build_plan(
    targets: list[dict[str, Any]],
    resolve: Callable[[str], Optional[str]],
    *,
    verify: Optional[Callable[[str], tuple[int, Optional[str]]]] = verify_poster_url,
    delay: float = VERIFY_DELAY_SECONDS,
    sleeper: Callable[[float], None] = time.sleep,
) -> dict[str, Any]:
    """Fetch each target's Letterboxd poster and keep only the verified ones.

    ``resolve`` returns the Letterboxd poster for a slug or None, and raises
    ``LetterboxdBlocked`` when Letterboxd keeps answering with a challenge. A
    block stops the run; posters found before it stay in the plan.
    """
    counts: dict[str, Any] = {
        "selected": len(targets),
        "requested": 0,
        "found": 0,
        "planned": 0,
        "missing": 0,
        "unverified": 0,
        "failed": 0,
        "blocked": False,
    }
    plan_rows: list[dict[str, Any]] = []
    blocked_reason: Optional[str] = None
    verified_once = False
    for target in targets:
        slug = target["slug"]
        counts["requested"] += 1
        try:
            found = resolve(slug)
        except LetterboxdBlocked as exc:
            counts["blocked"] = True
            blocked_reason = str(exc)
            break
        if not found or not is_letterboxd_poster_url(found):
            counts["missing"] += 1
            continue
        counts["found"] += 1
        if verify is not None:
            if verified_once and delay > 0:
                sleeper(delay)
            verified_once = True
            status, content_type = verify(found)
        else:
            status, content_type = 200, "image/jpeg"
        if status != 200 or not str(content_type or "").lower().startswith("image/"):
            counts["unverified"] += 1
            continue
        plan_rows.append({
            "slug": slug,
            "old_url": target["old_url"],
            "old_source": target["old_source"],
            "new_url": found,
            "new_source": TARGET_SOURCE,
            "verify_status": status,
        })
        counts["planned"] += 1
    counts["failed"] = counts["missing"] + counts["unverified"]
    return {
        "generated_at": _now(),
        "counts": counts,
        "blocked_reason": blocked_reason,
        "rows": plan_rows,
    }


def write_plan(plan: dict[str, Any], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(plan, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(path)


def load_plan(path: Path) -> dict[str, Any]:
    plan = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(plan, dict) or not isinstance(plan.get("rows"), list):
        raise PosterPlanError(f"{path}: not a poster plan")
    return plan


def _match_for(row: dict[str, Any], *, current_url: Any) -> dict[str, str]:
    if isinstance(current_url, str) and current_url.strip():
        return {"slug": f"eq.{row['slug']}", "poster_url": f"eq.{current_url.strip()}"}
    return {"slug": f"eq.{row['slug']}", "poster_url": "is.null"}


async def _apply(
    rows: list[dict[str, Any]],
    *,
    forward: bool,
    update_one: Callable[[str, dict[str, str], dict[str, Any]], Any],
) -> dict[str, Any]:
    applied: list[str] = []
    skipped: list[dict[str, str]] = []
    for row in (rows if forward else list(reversed(rows))):
        if forward:
            match = _match_for(row, current_url=row.get("old_url"))
            values = {"poster_url": row["new_url"], "poster_source": row.get("new_source") or TARGET_SOURCE}
        else:
            match = _match_for(row, current_url=row.get("new_url"))
            values = {"poster_url": row.get("old_url"), "poster_source": row.get("old_source")}
        ok = await update_one("films", match, values)
        if ok:
            applied.append(row["slug"])
        else:
            skipped.append({"slug": row["slug"], "reason": "no single matching films row"})
    return {"applied": applied, "skipped": skipped}


def _require_ops() -> str:
    from app.config import settings

    if not settings.supabase_enabled:
        raise PosterPlanError("refusing to write: Supabase ops credentials are not set")
    from urllib.parse import urlparse

    return urlparse(settings.supabase_url).netloc


def commit_plan(plan: dict[str, Any]) -> dict[str, Any]:
    host = _require_ops()
    from app import supabase_ops

    rows = [row for row in plan["rows"] if is_letterboxd_poster_url(row.get("new_url"))]
    result = asyncio.run(_apply(rows, forward=True, update_one=supabase_ops.update_one))
    result["target"] = host
    return result


def rollback_plan(plan: dict[str, Any]) -> dict[str, Any]:
    host = _require_ops()
    from app import supabase_ops

    result = asyncio.run(_apply(plan["rows"], forward=False, update_one=supabase_ops.update_one))
    result["target"] = host
    return result


def run_dry_run(args: argparse.Namespace) -> dict[str, Any]:
    url, key = public_credentials(args.env_file)
    films = read_films(url, key, limit=args.limit)
    targets = select_targets(films)
    if args.slug:
        wanted = {slug.strip().lower() for slug in args.slug}
        targets = [target for target in targets if target["slug"].lower() in wanted]
    from app.services.follower_refresh import chrome131_fetch

    cache_path = Path(args.cache) if args.cache else Path(__file__).resolve().parents[1] / "tmdb_cache" / "letterboxd_posters.json"
    resolver = PosterResolver(fetch=chrome131_fetch, delay=args.delay, cache_path=cache_path)
    try:
        plan = build_plan(
            targets,
            resolver.resolve,
            verify=None if args.no_verify else verify_poster_url,
        )
    finally:
        resolver.close()
    plan["counts"]["films_read"] = len(films)
    plan["counts"]["resolver"] = resolver.stats
    plan["target_host"] = httpx.URL(url).host
    return plan


def _print_summary(plan: dict[str, Any], path: Path) -> None:
    counts = plan["counts"]
    print(f"films read {counts.get('films_read', '?')}")
    print(f"targets {counts['selected']} (not on ltrbxd.com)")
    print(f"requested {counts['requested']}")
    print(f"found {counts['found']}")
    print(f"planned {counts['planned']}")
    print(f"failed {counts['failed']} (missing {counts['missing']}, unverified {counts['unverified']})")
    if counts.get("blocked"):
        print(f"BLOCKED: {plan.get('blocked_reason')}")
    print(f"plan written to {path} (dry-run: nothing written to Supabase)")


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Replace non-Letterboxd film posters. Dry-run unless --commit or --rollback.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--commit", action="store_true", help="Apply the saved plan to films with the ops login.")
    mode.add_argument("--rollback", action="store_true", help="Restore the films rows from the saved plan.")
    parser.add_argument("--plan", default=DEFAULT_PLAN_NAME, help="Plan JSON path. Default: poster-plan.json.")
    parser.add_argument("--env-file", default=None, help="File with the Supabase URL on line 1 and anon key on line 2.")
    parser.add_argument("--delay", type=float, default=DEFAULT_DELAY, help="Seconds between Letterboxd film page requests.")
    parser.add_argument("--cache", default=None, help="Poster cache JSON. Default: backend/tmdb_cache/letterboxd_posters.json.")
    parser.add_argument("--no-verify", action="store_true", help="Skip the HTTP 200 check on each new poster URL.")
    parser.add_argument("--limit", type=int, default=None, help="Read only the first N films rows.")
    parser.add_argument("--slug", action="append", default=None, help="Only this slug. Repeat for more.")
    args = parser.parse_args(argv)
    path = Path(args.plan)
    try:
        if args.commit:
            result = commit_plan(load_plan(path))
            print(f"target {result['target']}")
            print(f"updated {len(result['applied'])} skipped {len(result['skipped'])}")
            for item in result["skipped"]:
                print(f"  skipped {item['slug']}: {item['reason']}")
            return 0 if not result["skipped"] else 1
        if args.rollback:
            result = rollback_plan(load_plan(path))
            print(f"target {result['target']}")
            print(f"restored {len(result['applied'])} skipped {len(result['skipped'])}")
            for item in result["skipped"]:
                print(f"  skipped {item['slug']}: {item['reason']}")
            return 0 if not result["skipped"] else 1
        plan = run_dry_run(args)
        write_plan(plan, path)
        _print_summary(plan, path)
        return 2 if plan["counts"].get("blocked") else 0
    except PosterPlanError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
