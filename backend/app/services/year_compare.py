"""How one 2026 wrap compares with every other saved 2026 wrap.

The pool is every ``year_wrapped`` row for 2026 with ``status = 'ok'``. One
in-memory aggregate holds only slugs, ratings, and counts; payloads are dropped
page by page while the aggregate is built in the background. A request never
waits on that read: until a fresh aggregate exists, ``compare`` is ``None``.

No username from the pool ever leaves this module. A failed read also means
``compare`` is ``None``; it never turns into a failed request.
"""

from __future__ import annotations

import asyncio
import copy
import logging
import time
from array import array
from bisect import bisect_left, bisect_right
from typing import Any, Iterable, Optional

from app.services.diary_year import WRAPPED_YEAR
from app.services.year_store import film_slug, servable_payload

logger = logging.getLogger("letterboxd_wrapped.year_compare")

COMPARE_YEAR = WRAPPED_YEAR
MIN_PEOPLE = 100
MIN_RATERS = 10
MIN_RATING_GAP = 1.0
TTL_SECONDS = 1800
RETRY_SECONDS = 60
PAGE_SIZE = 100
_RESULT_MAX = 2000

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


async def _read_compare_aggregate(year: int = COMPARE_YEAR, page_size: int = PAGE_SIZE) -> Optional[CompareAggregate]:
    """Read every ok wrap for ``year`` page by page. None when any page fails."""
    from app.config import settings

    if not settings.supabase_enabled:
        return None
    from app import supabase_ops

    builder = _Builder(int(year))
    offset = 0
    while True:
        page = await supabase_ops.select_strict("year_wrapped", {
            "select": "username,status,payload",
            "year": f"eq.{int(year)}",
            "status": "eq.ok",
            "order": "username.asc",
            "limit": str(page_size),
            "offset": str(offset),
        })
        if page is None:
            return None
        for row in page:
            builder.add(row)
        if len(page) < page_size:
            return builder.finish()
        offset += page_size


_aggregate: Optional[CompareAggregate] = None
_built_at = 0.0
_retry_at = 0.0
_generation = 0
_refresh_task: Optional[asyncio.Task] = None
_result_cache: dict[tuple[int, str], dict[str, Any]] = {}


def reset_compare_cache() -> None:
    global _aggregate, _built_at, _retry_at, _generation, _refresh_task
    if _refresh_task is not None and not _refresh_task.done():
        _refresh_task.cancel()
    _refresh_task = None
    _aggregate = None
    _built_at = 0.0
    _retry_at = 0.0
    _generation += 1
    _result_cache.clear()


def _fresh_aggregate(now: Optional[float] = None) -> Optional[CompareAggregate]:
    if _aggregate is None:
        return None
    moment = time.monotonic() if now is None else now
    if moment - _built_at > TTL_SECONDS:
        return None
    return _aggregate


async def refresh_compare_aggregate(year: int = COMPARE_YEAR) -> bool:
    """Build a new aggregate in the background. False when the read failed."""
    global _aggregate, _built_at, _retry_at, _generation
    try:
        aggregate = await _read_compare_aggregate(year)
    except asyncio.CancelledError:
        raise
    except Exception:
        logger.exception("compare aggregate read failed")
        aggregate = None
    if aggregate is None:
        _retry_at = time.monotonic() + RETRY_SECONDS
        if _aggregate is not None and time.monotonic() - _built_at > TTL_SECONDS:
            _aggregate = None
        return False
    _aggregate = aggregate
    _built_at = time.monotonic()
    _retry_at = 0.0
    _generation += 1
    _result_cache.clear()
    return True


async def ensure_compare_aggregate() -> bool:
    if _fresh_aggregate() is not None:
        return True
    return await refresh_compare_aggregate()


async def compare_refresh_loop(interval: float = 60.0) -> None:
    """Keep the aggregate fresh while the app runs."""
    from app.config import settings

    while True:
        try:
            if settings.supabase_enabled:
                await ensure_compare_aggregate()
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("compare refresh loop failed")
        await asyncio.sleep(interval)


def _schedule_refresh() -> None:
    global _refresh_task
    if _refresh_task is not None and not _refresh_task.done():
        return
    if time.monotonic() < _retry_at:
        return
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return
    _refresh_task = loop.create_task(refresh_compare_aggregate())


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


def _compute(agg: CompareAggregate, handle: str, entries: Any) -> Optional[dict[str, Any]]:
    uid = agg.user_index.get(handle)
    people = len(agg.usernames) - (1 if uid is not None else 0)
    if people < MIN_PEOPLE:
        return None

    own_count, own_order, own_ratings = _parse_entries(entries)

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


def compare_for(username: str, entries: Any, year: int = COMPARE_YEAR) -> Optional[dict[str, Any]]:
    """The compare block for one person, or None when unavailable or too few people.

    Never waits on a database read. Starts a background refresh when the
    aggregate is missing or stale.
    """
    try:
        if int(year) != COMPARE_YEAR:
            return None
    except (TypeError, ValueError):
        return None
    handle = str(username or "").strip().lstrip("@").lower()
    agg = _fresh_aggregate()
    if agg is None:
        _schedule_refresh()
        return None
    key = (_generation, handle)
    cached = _result_cache.get(key)
    if cached is not None:
        return copy.deepcopy(cached)
    result = _compute(agg, handle, entries)
    if result is None:
        return None
    if len(_result_cache) >= _RESULT_MAX:
        _result_cache.pop(next(iter(_result_cache)))
    _result_cache[key] = result
    return copy.deepcopy(result)
