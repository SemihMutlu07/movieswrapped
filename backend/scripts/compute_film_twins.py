"""Precompute Film Twin matches for a year of stored wraps.

DEFAULT IS DRY-RUN: it prints coverage, hub distribution, and sample matches
and writes nothing. Pass --commit to store ``film_twin`` on each wrap.

    cd backend
    python -m scripts.compute_film_twins --year 2026
    python -m scripts.compute_film_twins --year 2026 --opt-out-file data/film_twin_opt_out.txt
    python -m scripts.compute_film_twins --year 2026 --opt-in-file data/film_twin_opt_in.txt --commit

Pool: ``year_wrapped`` rows for ``--year`` with ``status = 'ok'`` and a
non-empty ``payload.entries``. Usernames in the opt-out file are dropped from
the pool (they neither receive nor serve as a twin).

Consent: a twin card shows one person's username and profile to another, and
nobody agreed to that at signup. So ``--commit`` only runs with
``--opt-in-file``, and only the usernames in it are matched, on both sides. Posters come from the
``films`` catalog. A match is omitted unless core, wildcard, and gift films
all have a non-empty poster. ``unseen_favorites`` lists up to five more
films the twin rated 4.0+ that this user has not logged; a film without a
catalog poster is skipped.

This command does not scrape Letterboxd, does not call TMDB, and does not
touch the wrap mail drop. ``--commit`` reads year_wrapped first and refuses
to write if that read fails.
"""
from __future__ import annotations

import argparse
import copy
import json
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Iterable, Optional

from app.services.year_store import film_slug, load_film_map, load_wrap_map, servable_payload

MIN_SHARED_RATED = 5
SHRINK_K = 5
RATING_SPAN = 4.5
CORE_MIN = 4.0
GIFT_MIN = 4.5
UNSEEN_MIN = 4.0
UNSEEN_LIMIT = 5
HUB_FRACTION = 0.025
HUB_MIN = 3
COLD_MIN_SHARED_WATCHED = 3
COLD_MIN_WEIGHTED_JACCARD = 0.08
DEFAULT_OPT_OUT = Path(__file__).resolve().parents[1] / "data" / "film_twin_opt_out.txt"


def load_opt_out(path: Optional[Path]) -> set[str]:
    """Usernames from a newline file. Missing file is an empty set."""
    if path is None:
        return set()
    if not path.is_file():
        return set()
    names: set[str] = set()
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip().lower().lstrip("@")
        if not line or line.startswith("#"):
            continue
        names.add(line)
    return names


def _rating(value: Any) -> Optional[float]:
    if isinstance(value, bool) or value is None:
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    if number <= 0:
        return None
    return number


def _poster(value: Any) -> Optional[str]:
    if isinstance(value, str) and value.strip():
        return value.strip()
    return None


def _year(value: Any) -> Optional[int]:
    if isinstance(value, bool) or value is None:
        return None
    try:
        year = int(value)
    except (TypeError, ValueError):
        return None
    if 1870 <= year <= 2100:
        return year
    return None


def diary_from_row(row: dict[str, Any]) -> Optional[dict[str, Any]]:
    """A pool member: ok status, non-empty entries, username."""
    if str(row.get("status") or "") != "ok":
        return None
    payload = row.get("payload")
    if not servable_payload(payload):
        return None
    username = str(row.get("username") or payload.get("username") or "").strip().lower()
    if not username:
        return None
    watched: set[str] = set()
    ratings: dict[str, float] = {}
    titles: dict[str, str] = {}
    years: dict[str, int] = {}
    for entry in payload.get("entries") or []:
        if not isinstance(entry, dict):
            continue
        slug = film_slug(entry)
        if not slug:
            continue
        watched.add(slug)
        title = str(entry.get("title") or slug).strip() or slug
        titles[slug] = title
        year = _year(entry.get("release_year") if entry.get("release_year") is not None else entry.get("year"))
        if year is not None:
            years[slug] = year
        rating = _rating(entry.get("rating"))
        if rating is None:
            continue
        previous = ratings.get(slug)
        ratings[slug] = rating if previous is None else max(previous, rating)
    if not watched:
        return None
    mean = (sum(ratings.values()) / len(ratings)) if ratings else 0.0
    return {
        "username": username,
        "watched": watched,
        "ratings": ratings,
        "titles": titles,
        "years": years,
        "mean": mean,
        "row": row,
    }


def build_pool(
    rows: Iterable[dict[str, Any]],
    opt_out: Optional[set[str]] = None,
    opt_in: Optional[set[str]] = None,
) -> dict[str, dict[str, Any]]:
    """``opt_in`` None means everyone (dry runs only). An empty set means nobody."""
    blocked = {name.lower() for name in (opt_out or set())}
    pool: dict[str, dict[str, Any]] = {}
    for row in rows:
        member = diary_from_row(row)
        if member is None:
            continue
        if member["username"] in blocked:
            continue
        if opt_in is not None and member["username"] not in opt_in:
            continue
        pool[member["username"]] = member
    return pool


def document_frequency(pool: dict[str, dict[str, Any]]) -> dict[str, int]:
    counts: dict[str, int] = defaultdict(int)
    for member in pool.values():
        for slug in member["watched"]:
            counts[slug] += 1
    return dict(counts)


def idf(slug: str, df: dict[str, int], n_users: int) -> float:
    freq = df.get(slug, 0)
    if n_users <= 0 or freq <= 0:
        return 0.0
    return math.log(n_users / freq)


def rating_closeness(rating_u: float, rating_v: float, mean_u: float, mean_v: float) -> float:
    """Mean-centered closeness on the 0.5–5 star scale."""
    delta = abs((rating_u - mean_u) - (rating_v - mean_v))
    return max(0.0, 1.0 - delta / RATING_SPAN)


def shrinkage(shared: int, k: int = SHRINK_K) -> float:
    if shared <= 0:
        return 0.0
    return shared / (shared + k)


def rated_pair_score(
    left: dict[str, Any],
    right: dict[str, Any],
    df: dict[str, int],
    n_users: int,
) -> Optional[tuple[float, int, float]]:
    shared = [
        slug for slug in left["ratings"]
        if slug in right["ratings"]
    ]
    if len(shared) < MIN_SHARED_RATED:
        return None
    weights = 0.0
    total = 0.0
    for slug in shared:
        weight = idf(slug, df, n_users)
        close = rating_closeness(
            left["ratings"][slug],
            right["ratings"][slug],
            left["mean"],
            right["mean"],
        )
        total += close * weight
        weights += weight
    raw = (total / weights) if weights > 0 else 0.0
    # Weighted-average closeness is 1.0 whenever two users agree, even on hits.
    # Scale by mean IDF so a niche shared set outranks a blockbuster shared set.
    mean_idf = (weights / len(shared)) if shared else 0.0
    ceiling = math.log(n_users) if n_users > 1 else 1.0
    idf_factor = (mean_idf / ceiling) if ceiling > 0 else 0.0
    closeness = raw * shrinkage(len(shared))
    return closeness * idf_factor, len(shared), closeness


def watched_pair_score(
    left: dict[str, Any],
    right: dict[str, Any],
    df: dict[str, int],
    n_users: int,
) -> Optional[tuple[float, int, float]]:
    shared = left["watched"] & right["watched"]
    if len(shared) < COLD_MIN_SHARED_WATCHED:
        return None
    union = left["watched"] | right["watched"]
    inter_w = sum(idf(slug, df, n_users) for slug in shared)
    union_w = sum(idf(slug, df, n_users) for slug in union)
    weighted = (inter_w / union_w) if union_w > 0 else 0.0
    if weighted < COLD_MIN_WEIGHTED_JACCARD:
        return None
    closeness = weighted * shrinkage(len(shared))
    return closeness, len(shared), closeness


def pair_score(
    left: dict[str, Any],
    right: dict[str, Any],
    df: dict[str, int],
    n_users: int,
) -> Optional[dict[str, Any]]:
    rated = rated_pair_score(left, right, df, n_users)
    if rated is not None:
        score, shared_rated, closeness = rated
        return {
            "score": score,
            "closeness": closeness,
            "shared_rated": shared_rated,
            "shared_watched": len(left["watched"] & right["watched"]),
            "cold_start": False,
        }
    cold = watched_pair_score(left, right, df, n_users)
    if cold is None:
        return None
    score, _shared_watched, closeness = cold
    return {
        "score": score,
        "closeness": closeness,
        "shared_rated": len(set(left["ratings"]) & set(right["ratings"])),
        "shared_watched": len(left["watched"] & right["watched"]),
        "cold_start": True,
    }


def film_meta(
    slug: str,
    films: dict[str, dict[str, Any]],
    titles: dict[str, str],
    years: Optional[dict[str, int]] = None,
) -> Optional[dict[str, Any]]:
    row = films.get(slug) or {}
    poster = _poster(row.get("poster_url"))
    if not poster:
        return None
    title = str(row.get("title") or titles.get(slug) or slug).strip() or slug
    meta: dict[str, Any] = {
        "slug": slug,
        "title": title,
        "poster": poster,
        "film_url": f"https://letterboxd.com/film/{slug}/",
    }
    year = _year(row.get("year")) or _year((years or {}).get(slug))
    if year is not None:
        meta["year"] = year
    return meta


def pick_signature_films(
    user: dict[str, Any],
    twin: dict[str, Any],
    films: dict[str, dict[str, Any]],
    df: dict[str, int],
    n_users: int,
) -> Optional[dict[str, Any]]:
    """Core, wildcard, gift, and unseen favorites. Signature films need a catalog poster."""
    years = {**(user.get("years") or {}), **(twin.get("years") or {})}
    titles = {**user["titles"], **twin["titles"]}
    shared_favs: list[tuple[str, float, float, float]] = []
    for slug, user_rating in user["ratings"].items():
        twin_rating = twin["ratings"].get(slug)
        if twin_rating is None:
            continue
        if user_rating < CORE_MIN or twin_rating < CORE_MIN:
            continue
        meta = film_meta(slug, films, titles, years)
        if meta is None:
            continue
        close = rating_closeness(user_rating, twin_rating, user["mean"], twin["mean"])
        quality = ((user_rating + twin_rating) / 2.0) / 5.0
        score = idf(slug, df, n_users) * close * quality
        shared_favs.append((slug, score, user_rating, twin_rating))
    if len(shared_favs) < 2:
        return None
    shared_favs.sort(key=lambda item: (-item[1], item[0]))
    core_slug, _core_score, core_user, core_twin = shared_favs[0]
    rest = [item for item in shared_favs if item[0] != core_slug]
    rest.sort(key=lambda item: (df.get(item[0], 10**9), -idf(item[0], df, n_users), item[0]))
    wild_slug, _wild_score, wild_user, wild_twin = rest[0]

    gifts: list[tuple[float, str, float]] = []
    for slug, twin_rating in twin["ratings"].items():
        if twin_rating < GIFT_MIN:
            continue
        if slug in user["watched"]:
            continue
        meta = film_meta(slug, films, twin["titles"], years)
        if meta is None:
            continue
        gifts.append((idf(slug, df, n_users) * twin_rating, slug, twin_rating))
    if not gifts:
        return None
    gifts.sort(key=lambda item: (-item[0], item[1]))
    gift_slug, gift_rating = gifts[0][1], gifts[0][2]

    core_meta = film_meta(core_slug, films, user["titles"], years)
    wild_meta = film_meta(wild_slug, films, user["titles"], years)
    gift_meta = film_meta(gift_slug, films, twin["titles"], years)
    if not core_meta or not wild_meta or not gift_meta:
        return None
    return {
        "core_film": {**core_meta, "user_rating": core_user, "twin_rating": core_twin},
        "wildcard_film": {**wild_meta, "user_rating": wild_user, "twin_rating": wild_twin},
        "gift_film": {**gift_meta, "twin_rating": gift_rating},
        "unseen_favorites": pick_unseen_favorites(user, twin, films, df, n_users, exclude={gift_slug}),
    }


def pick_unseen_favorites(
    user: dict[str, Any],
    twin: dict[str, Any],
    films: dict[str, dict[str, Any]],
    df: dict[str, int],
    n_users: int,
    exclude: Optional[set[str]] = None,
) -> list[dict[str, Any]]:
    """Twin films rated 4.0+ that this user has not logged. Poster required."""
    years = {**(user.get("years") or {}), **(twin.get("years") or {})}
    blocked = set(exclude or ())
    ranked: list[tuple[float, float, str, dict[str, Any], float]] = []
    for slug, twin_rating in twin["ratings"].items():
        if twin_rating < UNSEEN_MIN:
            continue
        if slug in user["watched"] or slug in blocked:
            continue
        meta = film_meta(slug, films, twin["titles"], years)
        if meta is None:
            continue
        ranked.append((twin_rating, idf(slug, df, n_users), slug, meta, twin_rating))
    ranked.sort(key=lambda item: (-item[0], -item[1], item[2]))
    picked: list[dict[str, Any]] = []
    for _rating, _idf, _slug, meta, twin_rating in ranked[:UNSEEN_LIMIT]:
        picked.append({**meta, "twin_rating": twin_rating})
    return picked


def hub_cap(n_users: int) -> int:
    return max(HUB_MIN, math.ceil(HUB_FRACTION * n_users))


def ranked_candidates(
    pool: dict[str, dict[str, Any]],
    df: dict[str, int],
) -> dict[str, list[tuple[str, dict[str, Any]]]]:
    names = sorted(pool)
    n_users = len(names)
    ranked: dict[str, list[tuple[str, dict[str, Any]]]] = {name: [] for name in names}
    inverted: dict[str, list[str]] = defaultdict(list)
    for name, member in pool.items():
        for slug in member["watched"]:
            inverted[slug].append(name)
    neighbors: dict[str, set[str]] = {name: set() for name in names}
    for users in inverted.values():
        for left in users:
            for right in users:
                if left != right:
                    neighbors[left].add(right)
    for name in names:
        scored: list[tuple[str, dict[str, Any]]] = []
        for other in neighbors[name]:
            result = pair_score(pool[name], pool[other], df, n_users)
            if result is None or result["score"] <= 0:
                continue
            scored.append((other, result))
        scored.sort(key=lambda item: (-item[1]["score"], -item[1]["shared_watched"], item[0]))
        ranked[name] = scored
    return ranked


def assign_twins(
    pool: dict[str, dict[str, Any]],
    films: dict[str, dict[str, Any]],
    df: dict[str, int],
) -> dict[str, Optional[dict[str, Any]]]:
    n_users = len(pool)
    cap = hub_cap(n_users)
    ranked = ranked_candidates(pool, df)
    order = sorted(
        pool,
        key=lambda name: (
            -(ranked[name][0][1]["score"] if ranked[name] else -1.0),
            name,
        ),
    )
    taken: Counter[str] = Counter()
    assigned: dict[str, Optional[dict[str, Any]]] = {name: None for name in pool}
    for name in order:
        user = pool[name]
        for twin_name, meta in ranked[name]:
            if taken[twin_name] >= cap:
                continue
            signature = pick_signature_films(user, pool[twin_name], films, df, n_users)
            if signature is None:
                continue
            match_pct = int(round(max(0.0, min(1.0, meta["closeness"])) * 100))
            assigned[name] = {
                "twin_username": twin_name,
                "profile_url": f"https://letterboxd.com/{twin_name}/",
                "match_pct": match_pct,
                "shared_count": meta["shared_watched"],
                **signature,
            }
            taken[twin_name] += 1
            break
    return assigned


def compute_matches(
    rows: Iterable[dict[str, Any]],
    films: dict[str, dict[str, Any]],
    opt_out: Optional[set[str]] = None,
    opt_in: Optional[set[str]] = None,
) -> dict[str, Any]:
    pool = build_pool(rows, opt_out, opt_in)
    df = document_frequency(pool)
    twins = assign_twins(pool, films, df) if pool else {}
    matched = {name: twin for name, twin in twins.items() if twin}
    hubs = Counter(twin["twin_username"] for twin in matched.values())
    return {
        "pool_size": len(pool),
        "matched": len(matched),
        "omitted": len(pool) - len(matched),
        "hub_cap": hub_cap(len(pool)) if pool else HUB_MIN,
        "hubs": dict(hubs.most_common()),
        "twins": twins,
        "df": df,
        "opt_out": sorted(opt_out or []),
    }


def apply_twin_to_row(row: dict[str, Any], twin: Optional[dict[str, Any]]) -> dict[str, Any]:
    """Copy ``film_twin`` onto both the stats column and payload.stats."""
    updated = copy.deepcopy(row)
    stats = updated.get("stats") if isinstance(updated.get("stats"), dict) else {}
    stats = copy.deepcopy(stats)
    stats["film_twin"] = copy.deepcopy(twin)
    updated["stats"] = stats
    payload = updated.get("payload") if isinstance(updated.get("payload"), dict) else {}
    payload = copy.deepcopy(payload)
    payload_stats = payload.get("stats") if isinstance(payload.get("stats"), dict) else {}
    payload_stats = copy.deepcopy(payload_stats)
    payload_stats["film_twin"] = copy.deepcopy(twin)
    payload["stats"] = payload_stats
    updated["payload"] = payload
    return updated


def format_summary(result: dict[str, Any], year: int, *, commit: bool) -> str:
    lines = [
        f"year {year}",
        f"pool {result['pool_size']}",
        f"matched {result['matched']}",
        f"omitted {result['omitted']}",
        f"hub_cap {result['hub_cap']}",
        f"opt_out {len(result['opt_out'])}",
    ]
    if result["opt_out"]:
        lines.append("opt_out names: " + ", ".join(result["opt_out"]))
    hubs = result["hubs"]
    if hubs:
        top = ", ".join(f"{name}:{count}" for name, count in list(hubs.items())[:8])
        lines.append(f"hubs {top}")
        lines.append(f"hub_max {max(hubs.values())}")
    else:
        lines.append("hubs none")
    samples = [
        (name, twin) for name, twin in sorted(result["twins"].items())
        if twin
    ][:5]
    for name, twin in samples:
        lines.append(
            f"sample @{name} -> @{twin['twin_username']} "
            f"{twin['match_pct']}% shared {twin['shared_count']} "
            f"core {twin['core_film']['slug']} "
            f"wildcard {twin['wildcard_film']['slug']} "
            f"gift {twin['gift_film']['slug']} "
            f"unseen {len(twin.get('unseen_favorites') or [])}"
        )
    lines.append("commit: writing film_twin" if commit else "dry-run: nothing written")
    return "\n".join(lines)


def collect_slugs(rows: Iterable[dict[str, Any]]) -> list[str]:
    slugs: list[str] = []
    seen: set[str] = set()
    for row in rows:
        payload = row.get("payload") if isinstance(row.get("payload"), dict) else {}
        for entry in payload.get("entries") or []:
            if not isinstance(entry, dict):
                continue
            slug = film_slug(entry)
            if slug and slug not in seen:
                seen.add(slug)
                slugs.append(slug)
    return slugs


async def load_year_rows(year: int) -> Optional[list[dict[str, Any]]]:
    stored = await load_wrap_map(year)
    if stored is None:
        return None
    return list(stored.values())


async def load_catalog(slugs: list[str]) -> Optional[dict[str, dict[str, Any]]]:
    return await load_film_map(slugs)


async def commit_twins(year: int, rows: list[dict[str, Any]], twins: dict[str, Optional[dict[str, Any]]]) -> int:
    from app import supabase_ops

    written = 0
    by_name = {str(row.get("username") or "").lower(): row for row in rows}
    for username, twin in twins.items():
        row = by_name.get(username)
        if row is None:
            continue
        updated = apply_twin_to_row(row, twin)
        ok = await supabase_ops.update(
            "year_wrapped",
            {"username": f"eq.{username}", "year": f"eq.{int(year)}"},
            {"stats": updated["stats"], "payload": updated["payload"]},
        )
        if not ok:
            print(f"year_wrapped update failed for @{username}", flush=True)
            return -1
        written += 1
    return written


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
        username = str(payload.get("username") or path.stem).strip().lower()
        rows.append({
            "username": username,
            "year": payload.get("year"),
            "status": "ok" if servable_payload(payload) else "empty",
            "payload": payload,
            "stats": payload.get("stats") if isinstance(payload.get("stats"), dict) else {},
        })
    return rows


def films_from_rows(rows: Iterable[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Local dry-run catalog: posters already stored on diary entries."""
    films: dict[str, dict[str, Any]] = {}
    for row in rows:
        payload = row.get("payload") if isinstance(row.get("payload"), dict) else {}
        stats = payload.get("stats") if isinstance(payload.get("stats"), dict) else {}
        entries = list(payload.get("entries") or []) + list(stats.get("top_rated") or [])
        for entry in entries:
            if not isinstance(entry, dict):
                continue
            slug = film_slug(entry)
            poster = _poster(entry.get("poster_url"))
            if not slug or not poster:
                continue
            row = {
                "slug": slug,
                "title": entry.get("title") or slug,
                "poster_url": poster,
            }
            year = _year(entry.get("release_year") if entry.get("release_year") is not None else entry.get("year"))
            if year is not None:
                row["year"] = year
            films[slug] = row
    return films


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Precompute Film Twin matches. Dry-run unless --commit.")
    parser.add_argument("--year", type=int, default=2026)
    parser.add_argument("--opt-out-file", default=str(DEFAULT_OPT_OUT), help="Newline-separated usernames to exclude.")
    parser.add_argument("--opt-in-file", default=None, help="Newline-separated usernames who agreed to be shown. Required with --commit.")
    parser.add_argument("--from-dir", default=None, help="Read prepared JSON files instead of Supabase year_wrapped.")
    parser.add_argument("--dry-run", action="store_true", help="Print the summary and write nothing (the default).")
    parser.add_argument("--commit", action="store_true", help="Write film_twin onto year_wrapped. Default is a dry run.")
    args = parser.parse_args(argv)
    if args.commit and args.dry_run:
        print("pass either --commit or --dry-run, not both", flush=True)
        return 2
    commit = bool(args.commit)
    opt_in = load_opt_out(Path(args.opt_in_file)) if args.opt_in_file else None
    if commit and not opt_in:
        print("--commit needs --opt-in-file with at least one username: nobody is shown to a stranger without agreeing", flush=True)
        return 2
    opt_out = load_opt_out(Path(args.opt_out_file) if args.opt_out_file else None)

    if args.from_dir:
        rows = rows_from_dir(Path(args.from_dir))
        films = films_from_rows(rows)
    else:
        import asyncio

        rows = asyncio.run(load_year_rows(args.year))
        if rows is None:
            print("could not read year_wrapped", flush=True)
            return 2
        films = asyncio.run(load_catalog(collect_slugs(rows)))
        if films is None:
            print("could not read films", flush=True)
            return 2

    result = compute_matches(rows, films, opt_out, opt_in)
    print(format_summary(result, args.year, commit=commit), flush=True)
    if not commit:
        return 0
    for name in opt_out:
        result["twins"].setdefault(name, None)
    # A twin stored before someone's consent was asked for comes off too.
    for row in rows:
        stats = row.get("stats") if isinstance(row.get("stats"), dict) else {}
        if stats.get("film_twin"):
            result["twins"].setdefault(str(row.get("username") or "").lower(), None)

    if args.from_dir:
        print("refusing to write: --from-dir is a local dry-run source", flush=True)
        return 2

    from app.config import settings

    if not settings.supabase_enabled:
        print("refusing to write: Supabase ops credentials are not set", flush=True)
        return 2

    import asyncio

    written = asyncio.run(commit_twins(args.year, rows, result["twins"]))
    if written < 0:
        return 1
    print(f"wrote film_twin on {written} row(s)", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
