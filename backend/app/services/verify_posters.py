"""Check where the posters in generated wraps come from. Read-only.

    cd backend
    python -m app.services.verify_posters --year 2026 --source supabase
    python -m app.services.verify_posters --year 2026 --source json

Violations (exit 1):
- a TMDB poster on a film that has a Letterboxd poster
- a TMDB poster on a film whose TMDB poster was cleared as a different movie
- a poster URL that is neither a Letterboxd film poster nor a TMDB image

For each remaining TMDB poster this reads the Letterboxd film page once, at the
batch's polite pace, and stops at the first failed page. Films a batch confirmed
as having no Letterboxd poster in the last 24 hours are not read again. Run it from the home laptop.
A page that could not be read also exits 1. ``--offline`` skips those requests.
Missing posters are listed and do not fail the check.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Iterable, Optional

from app.services.letterboxd_posters import (
    FILM_DELAY_SECONDS,
    LetterboxdBlocked,
    PosterResolver,
    is_letterboxd_poster_url,
    poster_source_for_url,
    tmdb_poster_denylist,
)
from app.services.year_store import assigned_poster, film_slug, load_films_sync, load_wraps_sync, servable_payload


def _rows(payload: dict[str, Any]) -> list[dict[str, Any]]:
    stats = payload.get("stats") if isinstance(payload.get("stats"), dict) else {}
    return [row for row in [*(payload.get("entries") or []), *(stats.get("top_rated") or [])] if isinstance(row, dict)]


def wrap_slugs(payloads: Iterable[dict[str, Any]]) -> list[str]:
    return list(dict.fromkeys(film_slug(row) for payload in payloads for row in _rows(payload) if film_slug(row)))


def _source(url: Any) -> str:
    if not isinstance(url, str) or not url.strip():
        return "missing"
    if is_letterboxd_poster_url(url):
        return "letterboxd"
    return "tmdb" if poster_source_for_url(url) == "tmdb" else "invalid"


def verify_posters(
    payloads: list[dict[str, Any]],
    *,
    known_letterboxd: Iterable[str] = (),
    catalog: Optional[dict[str, dict[str, Any]]] = None,
    resolver: Optional[PosterResolver] = None,
    confirmed_absent: Iterable[str] = (),
) -> dict[str, Any]:
    """Count distinct films by poster source and collect violations.

    A film counts as missing only when no wrap has a poster for it.

    With ``catalog`` (films rows) each poster is the one the API would serve.
    ``confirmed_absent`` holds slugs whose Letterboxd page was just read and had none.
    """
    catalog = catalog or {}
    denied = tmdb_poster_denylist()
    has_letterboxd = {slug.lower() for slug in known_letterboxd}
    has_letterboxd |= {slug.lower() for slug, film in catalog.items() if is_letterboxd_poster_url(film.get("poster_url"))}
    seen: dict[tuple[str, str], dict[str, Any]] = {}
    entries = {"letterboxd": 0, "tmdb": 0, "missing": 0, "invalid": 0}

    for payload in payloads:
        entry_count = len([row for row in payload.get("entries") or [] if isinstance(row, dict)])
        for index, row in enumerate(_rows(payload)):
            raw_slug = film_slug(row)
            slug = raw_slug.lower()
            url = row.get("poster_url")
            film = catalog.get(raw_slug)
            if film and _source(url) != "invalid":
                url = assigned_poster(row, film)[0]
            source = _source(url)
            if source == "letterboxd" and slug:
                has_letterboxd.add(slug)
            if index < entry_count:
                entries[source] += 1
            key = (slug or f"?{row.get('title')}", source)
            item = seen.setdefault(key, {
                "slug": slug, "title": row.get("title"), "year": row.get("release_year"),
                "poster_url": url if source != "missing" else None, "users": set(),
            })
            item["users"].add(str(payload.get("username") or ""))

    with_poster = {key for key, source in seen if source != "missing"}
    seen = {k: item for k, item in seen.items() if k[1] != "missing" or k[0] not in with_poster}
    counts = {"letterboxd": 0, "tmdb": 0, "missing": 0, "invalid": 0}
    violations: list[dict[str, Any]] = []
    missing: list[dict[str, Any]] = []
    unverified: list[str] = []
    cleared: list[dict[str, Any]] = []
    absent = {slug.lower() for slug in confirmed_absent}
    blocked = False

    try:
        for (_, source), item in sorted(seen.items()):
            counts[source] += 1
            users = sorted(item["users"])
            item = {**item, "users": users[:5], "user_count": len(users)}
            slug = item["slug"]
            if slug in denied:
                cleared.append({**item, "source": source})
            if source == "missing":
                missing.append(item)
            elif source == "invalid":
                violations.append({**item, "problem": "invalid_poster_url"})
            elif source == "tmdb":
                if slug in denied:
                    violations.append({**item, "problem": "cleared_film_has_tmdb_poster"})
                    continue
                if slug not in has_letterboxd and slug not in absent and resolver is not None:
                    if blocked or not slug:
                        unverified.append(slug or str(item["title"]))
                        continue
                    failed = int(resolver.stats.get("failed") or 0)
                    try:
                        found = resolver.resolve(slug)
                    except LetterboxdBlocked:
                        blocked, found = True, None
                    if is_letterboxd_poster_url(found):
                        has_letterboxd.add(slug)
                    elif blocked or int(resolver.stats.get("failed") or 0) > failed:
                        # Stop asking after the first failed page.
                        blocked = True
                        unverified.append(slug)
                        continue
                if slug in has_letterboxd:
                    violations.append({**item, "problem": "tmdb_where_letterboxd_exists"})
    finally:
        if resolver is not None:
            resolver.close()

    return {
        "ok": not violations and not unverified,
        "wraps": len(payloads),
        "films": counts,
        "entries": entries,
        "violations": violations,
        "unverified": unverified,
        "cleared_films": cleared,
        "missing": missing,
    }


def format_report(report: dict[str, Any], *, limit: int = 50) -> str:
    def line(counts: dict[str, int]) -> str:
        text = ", ".join(f"{key}={counts[key]}" for key in ("letterboxd", "tmdb", "missing"))
        return text + (f", invalid={counts['invalid']}" if counts["invalid"] else "")

    lines = [
        f"poster check: {'PASS' if report['ok'] else 'FAIL'} ({report['wraps']} wraps)",
        f"  films:   {line(report['films'])}",
        f"  entries: {line(report['entries'])}",
    ]
    for item in report["violations"]:
        lines.append(f"  VIOLATION {item['problem']}: {item['slug'] or item['title']} ({item['user_count']} user(s)) {item['poster_url']}")
    if report["unverified"]:
        lines.append(f"  UNVERIFIED {len(report['unverified'])} TMDB poster(s), Letterboxd page not read: " + ", ".join(report["unverified"][:limit]))
    for item in report["cleared_films"]:
        lines.append(f"  cleared film {item['slug']}: {item['source']}")
    if report["missing"]:
        lines.append(f"  missing posters ({len(report['missing'])} films):")
        for item in report["missing"][:limit]:
            lines.append(f"    {item['slug'] or '?'}  {item['title'] or ''} ({item['year'] or '?'})")
        if len(report["missing"]) > limit:
            lines.append(f"    ... {len(report['missing']) - limit} more in the report file")
    return "\n".join(lines)


def known_letterboxd_slugs(poster_cache: Path, film_meta: Path) -> set[str]:
    from app.services.batch_year import _load_json

    known = {slug for slug, url in _load_json(poster_cache).items() if is_letterboxd_poster_url(url)}
    known |= {
        slug for slug, film in _load_json(film_meta).items()
        if isinstance(film, dict) and is_letterboxd_poster_url(film.get("poster_url"))
    }
    return known


def _recently_absent(meta: dict[str, Any]) -> set[str]:
    from app.services.batch_year import _parse_stamp

    cutoff = datetime.now(timezone.utc) - timedelta(hours=24)
    absent = set()
    for slug, film in meta.items():
        stamp = _parse_stamp(film.get("no_letterboxd_poster_at")) if isinstance(film, dict) else None
        if stamp and stamp >= cutoff:
            absent.add(slug)
    return absent


def check_after_batch(result: dict[str, Any], *, year: int, store: str) -> bool:
    """Verify the wraps a finished batch produced. True when the check passed."""
    from app.services import batch_year

    payloads = []
    for row in result.get("rows") or []:
        if row.get("held_back") or row.get("status") in ("scrape_blocked", "partial", "private_or_missing"):
            continue
        payload = batch_year.load_existing(row["username"], year)
        if servable_payload(payload):
            payloads.append(payload)
    meta_path = batch_year.default_film_meta_path()
    catalog: dict[str, dict[str, Any]] = {}
    if store in ("supabase", "both") and payloads:
        loaded = load_films_sync(wrap_slugs(payloads))
        if loaded is None:
            print("poster check: FAIL (could not read the films table)")
            return False
        catalog = loaded
    resolver = PosterResolver(fetch=batch_year.chrome131_fetch, delay=FILM_DELAY_SECONDS)
    if (result.get("enrich") or {}).get("poster_blocked") or result.get("stopped"):

        def _refuse(slug: str) -> Optional[str]:
            raise LetterboxdBlocked("Letterboxd was blocking during this batch")

        resolver.resolve = _refuse  # type: ignore[method-assign]
    report = verify_posters(
        payloads,
        known_letterboxd=known_letterboxd_slugs(batch_year.default_poster_cache_path(), meta_path),
        catalog=catalog,
        resolver=resolver,
        confirmed_absent=_recently_absent(batch_year._load_json(meta_path)),
    )
    path = Path(result.get("report") or batch_year.report_path(year)).with_name(f"{year}-poster-check.json")
    batch_year._atomic_json(path, report)
    print("\n" + format_report(report) + f"\nposter report: {path}", flush=True)
    return report["ok"]


def main(argv: Optional[list[str]] = None) -> int:
    from app.services import batch_year

    parser = argparse.ArgumentParser(description="Verify poster sources in generated wraps.")
    parser.add_argument("--year", type=int, default=2026)
    parser.add_argument("--source", choices=("json", "supabase"), default="json",
                        help="json: local diary files. supabase: what the API serves from year_wrapped and films.")
    parser.add_argument("--offline", action="store_true", help="Do not read Letterboxd film pages for TMDB posters.")
    parser.add_argument("--report", type=Path, default=None, help="Where to write the full JSON report.")
    args = parser.parse_args(argv)

    catalog: dict[str, dict[str, Any]] = {}
    if args.source == "supabase":
        wraps = load_wraps_sync(args.year)
        if wraps is None:
            print("Could not read year_wrapped. Check the Supabase ops credentials.")
            return 2
        payloads = [row["payload"] for row in wraps.values() if servable_payload(row.get("payload"))]
        loaded = load_films_sync(wrap_slugs(payloads))
        if loaded is None:
            print("Could not read the films table.")
            return 2
        catalog = loaded
    else:
        root = batch_year.store_root()
        names = {
            path.stem for folder in (root / str(args.year), root / "_batch" / "payloads" / str(args.year))
            for path in folder.glob("*.json") if path.name not in batch_year.SKIP_INDEX
        }
        payloads = [p for p in (batch_year.load_existing(name, args.year) for name in sorted(names)) if servable_payload(p)]
    if not payloads:
        print(f"No {args.year} wraps found in {args.source}.")
        return 2

    resolver = None
    if not args.offline:
        if os.getenv("RENDER", "").lower() == "true":
            parser.error("live checks run on the home laptop only; pass --offline")
        # No cache path: this command writes only its report.
        resolver = PosterResolver(fetch=batch_year.chrome131_fetch, delay=FILM_DELAY_SECONDS)
    report = verify_posters(
        payloads,
        known_letterboxd=known_letterboxd_slugs(batch_year.default_poster_cache_path(), batch_year.default_film_meta_path()),
        catalog=catalog,
        resolver=resolver,
        confirmed_absent=_recently_absent(batch_year._load_json(batch_year.default_film_meta_path())),
    )
    path = args.report or batch_year.store_root() / "_batch" / f"{args.year}-poster-check.json"
    batch_year._atomic_json(path, report)
    print(format_report(report))
    print(f"report: {path}")
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
