"""Compute and read the ``compare`` block for a year wrap.

The comparison pool is every ``year_wrapped`` row for the year with
``status = 'ok'``. The precompute script (``scripts/compute_year_compare.py``)
builds one compact in-memory aggregate and stores each person's block under
``stats.compare`` and ``payload.stats.compare``. The API only reads that stored
block or returns ``None``; it never scans the pool at request time.

No username from the pool ever leaves this module.
"""

from __future__ import annotations

import copy
from array import array
from bisect import bisect_left
from typing import Any, Iterable, Optional

from app.services.diary_year import WRAPPED_YEAR
from app.services.year_store import film_slug, servable_payload

COMPARE_YEAR = WRAPPED_YEAR
MIN_PEOPLE = 100
MIN_RATERS = 10
MIN_RATING_GAP = 1.0

_EPSILON = 1e-9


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


class CompareAggregate:
    """Compact pool snapshot: per-user films and counts, per-film watchers and rating totals."""

    __slots__ = (
        "year",
        "usernames",
        "user_index",
        "entry_counts",
        "sorted_counts",
        "slug_names",
        "slug_ids",
        "user_films",
        "film_watchers",
        "film_rating_sum",
        "film_rater_count",
    )

    def __init__(
        self,
        year: int,
        usernames: list[str],
        entry_counts: list[int],
        slug_names: list[str],
        slug_ids: dict[str, int],
        user_films: list[array],
        film_watchers: list[array],
        film_rating_sum: list[float],
        film_rater_count: list[int],
    ) -> None:
        self.year = year
        self.usernames = usernames
        self.user_index = {name: index for index, name in enumerate(usernames)}
        self.entry_counts = entry_counts
        self.sorted_counts = sorted(entry_counts)
        self.slug_names = slug_names
        self.slug_ids = slug_ids
        self.user_films = user_films
        self.film_watchers = film_watchers
        self.film_rating_sum = film_rating_sum
        self.film_rater_count = film_rater_count


class _Builder:
    """Fold rows into compact arrays without keeping the payloads."""

    def __init__(self, year: int) -> None:
        self.year = year
        self.usernames: list[str] = []
        self.entry_counts: list[int] = []
        self.slug_names: list[str] = []
        self.slug_ids: dict[str, int] = {}
        self.user_films: list[list[int]] = []
        self.film_watchers: list[list[int]] = []
        self.film_rating_sum: list[float] = []
        self.film_rater_count: list[int] = []
        self._seen_users: set[str] = set()

    def _slug_id(self, slug: str) -> int:
        found = self.slug_ids.get(slug)
        if found is not None:
            return found
        new_id = len(self.slug_names)
        self.slug_ids[slug] = new_id
        self.slug_names.append(slug)
        self.film_watchers.append([])
        self.film_rating_sum.append(0.0)
        self.film_rater_count.append(0)
        return new_id

    def add(self, row: dict[str, Any]) -> None:
        if not isinstance(row, dict):
            return
        if str(row.get("status") or "").strip().lower() != "ok":
            return
        row_year = row.get("year")
        if row_year is not None:
            try:
                if int(row_year) != self.year:
                    return
            except (TypeError, ValueError):
                return
        payload = row.get("payload")
        if not servable_payload(payload):
            return
        username = str(row.get("username") or payload.get("username") or "").strip().lower()
        if not username or username in self._seen_users:
            return
        entries = payload.get("entries") or []
        entry_count = 0
        watched: list[int] = []
        ratings: dict[int, float] = {}
        seen: set[int] = set()
        for entry in entries:
            if not isinstance(entry, dict):
                continue
            entry_count += 1
            slug = film_slug(entry)
            if not slug:
                continue
            fid = self._slug_id(slug)
            if fid not in seen:
                seen.add(fid)
                watched.append(fid)
            rating = _rating(entry.get("rating"))
            if rating is not None:
                previous = ratings.get(fid)
                ratings[fid] = rating if previous is None else max(previous, rating)
        if entry_count == 0:
            return
        self._seen_users.add(username)
        uid = len(self.usernames)
        self.usernames.append(username)
        self.entry_counts.append(entry_count)
        self.user_films.append(watched)
        for fid in watched:
            self.film_watchers[fid].append(uid)
        for fid, rating in ratings.items():
            self.film_rating_sum[fid] += rating
            self.film_rater_count[fid] += 1

    def finish(self) -> CompareAggregate:
        return CompareAggregate(
            year=self.year,
            usernames=self.usernames,
            entry_counts=self.entry_counts,
            slug_names=self.slug_names,
            slug_ids=self.slug_ids,
            user_films=[array("I", films) for films in self.user_films],
            film_watchers=[array("I", watchers) for watchers in self.film_watchers],
            film_rating_sum=self.film_rating_sum,
            film_rater_count=self.film_rater_count,
        )


def build_compare_aggregate(rows: Iterable[dict[str, Any]], year: int = COMPARE_YEAR) -> CompareAggregate:
    builder = _Builder(int(year))
    for row in rows:
        builder.add(row)
    return builder.finish()


def _parse_entries(entries: Any) -> tuple[int, list[str], dict[str, float]]:
    entry_count = 0
    order: list[str] = []
    seen: set[str] = set()
    ratings: dict[str, float] = {}
    if not isinstance(entries, list):
        return 0, order, ratings
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        entry_count += 1
        slug = film_slug(entry)
        if not slug:
            continue
        if slug not in seen:
            seen.add(slug)
            order.append(slug)
        rating = _rating(entry.get("rating"))
        if rating is not None:
            previous = ratings.get(slug)
            ratings[slug] = rating if previous is None else max(previous, rating)
    return entry_count, order, ratings


def _in_pool(agg: CompareAggregate, uid: int, fid: int) -> bool:
    watchers = agg.film_watchers[fid]
    position = bisect_left(watchers, uid)
    return position < len(watchers) and watchers[position] == uid


def compute_compare(agg: CompareAggregate, username: str, entries: Any) -> Optional[dict[str, Any]]:
    """The compare block for one person against ``agg``, or None when not enough people."""
    handle = str(username or "").strip().lstrip("@").lower()
    uid = agg.user_index.get(handle)
    if uid is None:
        return None
    people = len(agg.usernames) - 1
    if people < MIN_PEOPLE:
        return None

    own_count, own_order, own_ratings = _parse_entries(entries)
    if own_count == 0:
        return None

    fewer = bisect_left(agg.sorted_counts, own_count)
    percentile = min(99, (100 * fewer) // people)

    own_fids: dict[str, int] = {}
    only: list[str] = []
    overlaps: dict[int, int] = {}
    for slug in own_order:
        fid = agg.slug_ids.get(slug)
        if fid is None:
            only.append(slug)
            continue
        own_fids[slug] = fid
        watchers = agg.film_watchers[fid]
        if uid is None:
            other_count = len(watchers)
        else:
            other_count = len(watchers) - (1 if _in_pool(agg, uid, fid) else 0)
        if other_count == 0:
            only.append(slug)
            continue
        for watcher in watchers:
            if watcher == uid:
                continue
            overlaps[watcher] = overlaps.get(watcher, 0) + 1

    shared: Optional[dict[str, Any]] = None
    if overlaps:
        best_count = max(overlaps.values())
        best_uid = min(
            (watcher for watcher, count in overlaps.items() if count == best_count),
            key=lambda watcher: agg.usernames[watcher],
        )
        other_films = set(agg.user_films[best_uid])
        shared_slugs = [slug for slug in own_order if own_fids.get(slug) in other_films]
        shared = {"count": best_count, "slugs": shared_slugs}

    loved_choice: Optional[tuple[float, str, dict[str, Any]]] = None
    missed_choice: Optional[tuple[float, str, dict[str, Any]]] = None
    for slug, you in own_ratings.items():
        fid = agg.slug_ids.get(slug)
        if fid is None:
            continue
        total = agg.film_rating_sum[fid]
        count = agg.film_rater_count[fid]
        if uid is not None:
            # The pool includes this user's own rating; compare against the others only.
            total -= you
            count -= 1
        if count < MIN_RATERS:
            continue
        them = total / count
        gap = you - them
        item = {"slug": slug, "you": round(you, 2), "them": round(them, 2), "raters": count}
        if gap >= MIN_RATING_GAP - _EPSILON:
            if loved_choice is None or gap > loved_choice[0] + _EPSILON or (
                abs(gap - loved_choice[0]) <= _EPSILON and slug < loved_choice[1]
            ):
                loved_choice = (gap, slug, item)
        elif -gap >= MIN_RATING_GAP - _EPSILON:
            magnitude = -gap
            if missed_choice is None or magnitude > missed_choice[0] + _EPSILON or (
                abs(magnitude - missed_choice[0]) <= _EPSILON and slug < missed_choice[1]
            ):
                missed_choice = (magnitude, slug, item)

    return {
        "people": people,
        "percentile": percentile,
        "only": only,
        "shared": shared,
        "loved": loved_choice[2] if loved_choice else None,
        "missed": missed_choice[2] if missed_choice else None,
    }


def _row_username(row: dict[str, Any]) -> str:
    if not isinstance(row, dict):
        return ""
    payload = row.get("payload") if isinstance(row.get("payload"), dict) else {}
    return str(row.get("username") or payload.get("username") or "").strip().lower()


def plan_compares(
    rows: Iterable[dict[str, Any]], year: int = COMPARE_YEAR
) -> tuple[int, dict[str, Optional[dict[str, Any]]]]:
    """Pool size and one compare block (or None) per username, from one pool snapshot."""
    rows_list = [row for row in rows if isinstance(row, dict)]
    agg = build_compare_aggregate(rows_list, year)
    comparisons: dict[str, Optional[dict[str, Any]]] = {}
    for row in rows_list:
        username = _row_username(row)
        if not username or username in comparisons:
            continue
        if username not in agg.user_index:
            continue
        payload = row.get("payload")
        if not isinstance(payload, dict):
            continue
        entries = payload.get("entries")
        if not isinstance(entries, list) or not entries:
            comparisons[username] = None
            continue
        comparisons[username] = compute_compare(agg, username, entries)
    return len(agg.usernames), comparisons


def compute_compare_map(
    rows: Iterable[dict[str, Any]], year: int = COMPARE_YEAR
) -> dict[str, Optional[dict[str, Any]]]:
    return plan_compares(rows, year)[1]


def stored_compare(payload: Any) -> Optional[dict[str, Any]]:
    """A compare block read from a payload's stats, or None."""
    if not isinstance(payload, dict):
        return None
    stats = payload.get("stats")
    if not isinstance(stats, dict):
        return None
    compare = stats.get("compare")
    if not isinstance(compare, dict):
        return None
    return copy.deepcopy(compare)


async def load_wrap_compare(username: str, year: int) -> Optional[dict[str, Any]]:
    """Fresh stored compare for an ok wrap, read as one small row per request.

    Returns None when Supabase is off, the row is missing or not ok, or the
    read fails. A failed compare read never fails the wrap request.
    """
    from app.config import settings

    if not settings.supabase_enabled:
        return None
    from app import supabase_ops

    try:
        rows = await supabase_ops.select_strict("year_wrapped", {
            "select": "compare:stats->compare",
            "username": f"eq.{username}",
            "year": f"eq.{int(year)}",
            "status": "eq.ok",
            "limit": "1",
        })
    except Exception:
        return None
    if not rows or not isinstance(rows[0], dict):
        return None
    row = rows[0]
    if "compare" in row:
        value = row.get("compare")
    else:
        stats = row.get("stats")
        value = stats.get("compare") if isinstance(stats, dict) else None
    return copy.deepcopy(value) if isinstance(value, dict) else None
