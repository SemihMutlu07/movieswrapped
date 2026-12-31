"""Load prepared year JSON into Supabase. Dry-run unless ``--commit``.

Does not scrape Letterboxd and does not call TMDB. Ratings are copied from the
JSON ``diary_year`` already wrote; this command does not parse them again.

    cd backend
    python -m app.services.import_year_wrapped --year 2026

    python -m app.services.import_year_wrapped --year 2026 --commit

``--commit`` reads year_wrapped first and refuses to write if that read fails,
so a failed attempt cannot replace a payload that is already stored. Apply
``backend/migrations/016_year_wrapped_attempt.sql`` in the mw_new SQL editor
before ``--commit``. This command does not run that SQL.
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urlparse

from app.services.diary_year import store_root
from app.services.year_store import (
    apply_wrap_result,
    film_slug,
    load_films_sync,
    load_wraps_sync,
    merge_film,
    servable_payload,
)

_SKIP_NAMES = {"index.json"}


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _guess_source(url: str) -> Optional[str]:
    from app.services.letterboxd_posters import poster_source_for_url

    return poster_source_for_url(url)


def _poster_from(row: dict[str, Any]) -> Optional[tuple[str, str]]:
    """The row's poster with the source its URL host allows, or None.

    A stored ``poster_source`` is not trusted over the URL: a TMDB URL that was
    labelled ``letterboxd`` by an older merge comes back as ``tmdb``.
    """
    from app.services.letterboxd_posters import truthful_poster_source

    url = row.get("poster_url")
    if not isinstance(url, str) or not url.strip():
        return None
    url = url.strip()
    source = truthful_poster_source(url, row.get("poster_source"))
    if source not in ("letterboxd", "tmdb"):
        return None
    return url, source


def collect_films(payload: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """One catalog row per slug that already has a Letterboxd or TMDB poster."""
    found: dict[str, dict[str, Any]] = {}
    rows: list[dict[str, Any]] = []
    stats = payload.get("stats") if isinstance(payload.get("stats"), dict) else {}
    for entry in list(payload.get("entries") or []) + list(stats.get("top_rated") or []):
        if isinstance(entry, dict):
            rows.append(entry)
    for row in rows:
        poster = _poster_from(row)
        slug = film_slug(row)
        if not poster or not slug:
            continue
        url, source = poster
        candidate = {
            "slug": slug,
            "title": row.get("title"),
            "year": row.get("release_year") if isinstance(row.get("release_year"), int) else None,
            "poster_url": url,
            "poster_source": source,
            "updated_at": _now(),
        }
        found[slug] = merge_film(found.get(slug), candidate)
    return found


def plan_import(directory: Path, year: int) -> dict[str, Any]:
    """Count JSON files. Does not open a database connection."""
    good = 0
    empty = 0
    needs_rescrape = 0
    skipped: list[str] = []
    attempts: list[dict[str, Any]] = []
    films: dict[str, dict[str, Any]] = {}
    paths = sorted(directory.glob("*.json")) if directory.is_dir() else []
    for path in paths:
        if path.name in _SKIP_NAMES or path.name.startswith(("last_", "_")):
            skipped.append(path.name)
            continue
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            skipped.append(path.name)
            continue
        if not isinstance(payload, dict) or payload.get("ok") is not True:
            skipped.append(path.name)
            continue
        username = str(payload.get("username") or path.stem).strip().lower()
        if username != path.stem.lower():
            skipped.append(path.name)
            continue
        entries = payload.get("entries") if isinstance(payload.get("entries"), list) else []
        flagged = payload.get("needs_rescrape") is True and len(entries) > 0
        if flagged:
            detail = "needs_rescrape"
            needs_rescrape += 1
            good += 1
        elif entries:
            detail = "ok"
            good += 1
        else:
            detail = "empty_year"
            empty += 1
        attempt = {
            "username": username,
            "year": int(payload.get("year") or year),
            "detail_status": detail,
            "payload": payload,
            "stats": payload.get("stats"),
            "entry_count": len(entries),
            "reason": None,
            "source": payload.get("source") or "diary_html",
            "last_error": None if entries else "0 diary entries in the prepared file.",
        }
        attempts.append(attempt)
        for slug, film in collect_films(payload).items():
            films[slug] = merge_film(films.get(slug), film)
    return {
        "year": year,
        "directory": str(directory),
        "files": len(paths),
        "good": good,
        "empty": empty,
        "needs_rescrape": needs_rescrape,
        "skipped": skipped,
        "films": len(films),
        "attempts": attempts,
        "film_rows": films,
    }


def format_plan(plan: dict[str, Any], *, commit: bool) -> str:
    lines = [
        f"year {plan['year']}",
        f"directory {plan['directory']}",
        f"files {plan['files']}",
        f"good {plan['good']}",
        f"empty {plan['empty']}",
        f"needs_rescrape {plan.get('needs_rescrape', 0)}",
        f"skipped {len(plan['skipped'])}",
        f"films {plan['films']}",
    ]
    if plan["skipped"]:
        lines.append("skipped names: " + ", ".join(plan["skipped"]))
    if commit:
        lines.append("commit: writing year_wrapped and films")
    else:
        lines.append("dry-run: nothing written")
    return "\n".join(lines)


def rows_for_commit(
    plan: dict[str, Any],
    previous: dict[str, dict[str, Any]],
    existing_films: Optional[dict[str, dict[str, Any]]],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    wraps = []
    for attempt in plan["attempts"]:
        # An empty prepared file is a real empty year, not a failed scrape.
        # It still must not replace a payload that already has entries.
        if servable_payload(attempt.get("payload")):
            attempt = dict(attempt)
            # A flagged file is the diary to store. rating null stays null.
            # Status needs_rescrape is the flag, not a reason to drop the payload.
            flagged = attempt["payload"].get("needs_rescrape") is True
            attempt["detail_status"] = "needs_rescrape" if flagged else "ok"
        else:
            attempt = dict(attempt)
            attempt["detail_status"] = "empty_year"
        wraps.append(apply_wrap_result(previous.get(attempt["username"]), attempt) | {"generated_at": _now()})
    film_rows = []
    known = existing_films if existing_films is not None else {}
    for slug, incoming in sorted(plan["film_rows"].items()):
        merged = merge_film(known.get(slug), incoming)
        if not merged.get("poster_url"):
            continue
        film_rows.append(merged)
    return wraps, film_rows


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Import prepared year JSON into Supabase. Dry-run unless --commit.")
    parser.add_argument("--year", type=int, default=2026)
    parser.add_argument("--dir", default=None, help="Directory of <user>.json files. Default: data/year_wrapped/<year>.")
    parser.add_argument("--commit", action="store_true", help="Upsert into year_wrapped and films. Default is a dry run.")
    args = parser.parse_args(argv)
    directory = Path(args.dir) if args.dir else store_root() / str(args.year)
    plan = plan_import(directory, args.year)
    print(format_plan(plan, commit=args.commit), flush=True)
    if not args.commit:
        return 0

    from app.config import settings
    from app.services.batch_year import default_upsert

    if not settings.supabase_enabled:
        print("refusing to write: Supabase ops credentials are not set", flush=True)
        return 2
    host = urlparse(settings.supabase_url).netloc
    print(f"target {host}", flush=True)
    previous = load_wraps_sync(args.year)
    if previous is None:
        print("refusing to write: could not read year_wrapped, so a failed row might replace a good payload", flush=True)
        return 2
    existing_films = load_films_sync(list(plan["film_rows"]))
    if existing_films is None:
        print("refusing to write: could not read films, so an upsert might blank a stored poster", flush=True)
        return 2
    wraps, films = rows_for_commit(plan, previous, existing_films)
    for start in range(0, len(wraps), 20):
        if not default_upsert("year_wrapped", wraps[start:start + 20], "username,year"):
            print("year_wrapped upsert failed", flush=True)
            return 1
    for start in range(0, len(films), 100):
        if not default_upsert("films", films[start:start + 100], "slug"):
            print("films upsert failed", flush=True)
            return 1
    print(f"wrote wraps {len(wraps)} films {len(films)}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
