"""Repair or regenerate stored year-wrapped diaries.

The 2026 files were parsed from Letterboxd's 0–10 rateit value, and that
parser only halved values above 5. A real 2.5 was stored as 5.0, and an
unrated film was stored as 0.0. The JSON does not keep the raw value, so a
stored 3, 4, or 5 cannot be split into "real star" versus "doubled half"
without guessing.

``--repair-stored`` is safe on any machine. It nulls 0.0, recomputes
average / rated_count / top-rated, and sets ``needs_rescrape`` when an
ambiguous star remains. It does not change 1.0–5.0.

``--scrape`` fetches the diary again and overwrites the file. Letterboxd
answers datacenter IPs with a Cloudflare challenge, so run it from a
residential network. A challenge, a timeout, or an empty diary does not
replace the file already on disk. Posters already stored on top-rated rows
are copied onto the new stats when the film matches.

    cd backend
    python -m scripts.rescrape_year_wrapped --repair-stored
    python -m scripts.rescrape_year_wrapped --scrape --year 2026
    python -m scripts.rescrape_year_wrapped --scrape --year 2026 --only semihmutsuz

Commit ``backend/data/year_wrapped`` after the residential run.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any, Optional

from app.services.diary_year import (
    DiaryYearError,
    load_stored_year,
    merge_top_rated_posters,
    repair_stored_diary,
    scrape_diary_year,
    store_root,
    stored_year_path,
    write_stored_year,
)

USER_DELAY_SECONDS = 1.5
PAGE_DELAY_SECONDS = 1.5
USER_DEADLINE_SECONDS = 180


def _diary_paths(year: int) -> list[Path]:
    folder = store_root() / str(year)
    if not folder.is_dir():
        return []
    paths = []
    for path in sorted(folder.glob("*.json")):
        if path.name == "index.json":
            continue
        paths.append(path)
    return paths


def _usernames(year: int, only: Optional[str]) -> list[str]:
    if only:
        return [only]
    names = []
    for path in _diary_paths(year):
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if not isinstance(payload, dict) or payload.get("source") != "diary_html":
            continue
        username = str(payload.get("username") or path.stem).strip().lower()
        if username:
            names.append(username)
    return names


def repair_stored_files(year: int) -> dict[str, int]:
    """Apply the deterministic rating repair to every stored diary. No network."""
    tally = {"repaired": 0, "unchanged": 0, "skipped": 0, "needs_rescrape": 0}
    for path in _diary_paths(year):
        try:
            original = path.read_text(encoding="utf-8")
            payload = json.loads(original)
        except (OSError, json.JSONDecodeError):
            tally["skipped"] += 1
            continue
        if not isinstance(payload, dict) or payload.get("source") != "diary_html":
            tally["skipped"] += 1
            continue
        if not isinstance(payload.get("entries"), list):
            tally["skipped"] += 1
            continue
        repair_stored_diary(payload)
        if payload.get("needs_rescrape"):
            tally["needs_rescrape"] += 1
        dumped = json.dumps(payload, ensure_ascii=False, indent=2)
        if dumped == original:
            tally["unchanged"] += 1
            continue
        path.write_text(dumped, encoding="utf-8")
        tally["repaired"] += 1
    return tally


def _previous_top_rated(username: str, year: int) -> list[Any]:
    stored = load_stored_year(username, year)
    if not stored:
        return []
    top = (stored.get("stats") or {}).get("top_rated")
    return top if isinstance(top, list) else []


def scrape_stored_files(
    year: int,
    *,
    only: Optional[str] = None,
    sleeper=time.sleep,
    fetch=None,
) -> dict[str, Any]:
    """Re-scrape each stored user. Failures leave the previous file in place."""
    from app.services.follower_refresh import chrome131_fetch

    fetch = fetch or chrome131_fetch
    names = _usernames(year, only)
    report: dict[str, Any] = {"year": year, "wrote": [], "failed": [], "kept_previous": []}
    for index, username in enumerate(names):
        if index:
            sleeper(USER_DELAY_SECONDS)
        previous_entries = 0
        stored = load_stored_year(username, year)
        if stored:
            previous_entries = len(stored.get("entries") or [])
        try:
            payload = scrape_diary_year(
                username,
                year,
                fetch=fetch,
                sleeper=sleeper,
                deadline_seconds=USER_DEADLINE_SECONDS,
                allow_rss=False,
                page_delay=PAGE_DELAY_SECONDS,
            )
        except DiaryYearError as exc:
            report["failed"].append({"username": username, "code": exc.code, "message": exc.message})
            if stored_year_path(username, year).is_file():
                report["kept_previous"].append(username)
            print(f"  kept  @{username}: {exc.code}")
            continue
        if (payload.get("coverage") or {}).get("partial"):
            report["failed"].append({"username": username, "code": "partial_diary", "message": "Page cap hit."})
            report["kept_previous"].append(username)
            print(f"  kept  @{username}: partial diary")
            continue
        new_entries = payload.get("entries") or []
        if previous_entries and not new_entries:
            report["failed"].append({
                "username": username,
                "code": "empty_diary",
                "message": "Scrape returned no films, so the stored file was left in place.",
            })
            report["kept_previous"].append(username)
            print(f"  kept  @{username}: empty diary")
            continue
        stats = payload.setdefault("stats", {})
        stats["top_rated"] = merge_top_rated_posters(_previous_top_rated(username, year), stats.get("top_rated") or [])
        payload["needs_rescrape"] = False
        path = write_stored_year(payload)
        report["wrote"].append({"username": username, "path": str(path), "entries": len(new_entries)})
        print(f"  wrote @{username}: {len(new_entries)} films")
    return report


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Repair or re-scrape stored year-wrapped diaries.")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument(
        "--repair-stored",
        action="store_true",
        help="null unrated 0.0 ratings and recompute stats; do not contact Letterboxd",
    )
    mode.add_argument(
        "--scrape",
        action="store_true",
        help="re-scrape every stored diary from a residential network and clear needs_rescrape",
    )
    parser.add_argument("--year", type=int, default=2026)
    parser.add_argument("--only", help="one Letterboxd username (scrape mode)")
    args = parser.parse_args(argv)
    only = args.only.strip().lstrip("@").lower() if args.only else None
    if args.repair_stored:
        if only:
            print("--only is for --scrape. --repair-stored rewrites every stored diary.", file=sys.stderr)
            return 2
        tally = repair_stored_files(args.year)
        print(
            "repaired={repaired} unchanged={unchanged} skipped={skipped} needs_rescrape={needs_rescrape}".format(**tally)
        )
        return 0
    report = scrape_stored_files(args.year, only=only)
    print(f"wrote={len(report['wrote'])} failed={len(report['failed'])} kept_previous={len(report['kept_previous'])}")
    return 1 if report["failed"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
