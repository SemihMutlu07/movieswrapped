"""compare block for GET /api/year-wrapped: rules, cache, background build, no leaks."""

from __future__ import annotations

import asyncio
import json
import time
from unittest.mock import AsyncMock, PropertyMock, patch

import pytest
from httpx import ASGITransport, AsyncClient

from app import supabase_ops
from app.config import settings
from app.main import create_app
from app.routes.diary_year import reset_ready_cache
from app.security import reset_rate_limits
from app.services import year_compare
from app.services.year_compare import build_compare_aggregate, compare_for, reset_compare_cache


def _entry(slug: str, rating: float | None = None) -> dict:
    return {
        "slug": slug,
        "title": slug.replace("-", " ").title(),
        "rating": rating,
        "film_url": f"https://letterboxd.com/film/{slug}/",
    }


def _row(username: str, entries: list[dict], status: str = "ok", year: int = 2026) -> dict:
    return {
        "username": username,
        "year": year,
        "status": status,
        "payload": {
            "ok": True,
            "username": username,
            "year": year,
            "entries": entries,
            "stats": {"entry_count": len(entries)},
        },
    }


def _unique_fillers(count: int, prefix: str = "u", films_per_person: int = 1, start: int = 0) -> list[dict]:
    rows = []
    for index in range(start, start + count):
        name = f"{prefix}{index:04d}"
        entries = [_entry(f"{name}-film-{j}") for j in range(films_per_person)]
        rows.append(_row(name, entries))
    return rows


def _install(rows: list[dict]) -> None:
    reset_compare_cache()
    year_compare._aggregate = build_compare_aggregate(rows)
    year_compare._built_at = time.monotonic()


def _compare(rows: list[dict], requester_entries: list[dict], requester: str = "alice") -> dict | None:
    _install(rows)
    return compare_for(requester, requester_entries, 2026)


def test_compare_is_null_below_100_other_people():
    rows = _unique_fillers(99)  # requester is not in the pool: 99 people
    assert _compare(rows, [_entry("alice-film")]) is None

    rows = _unique_fillers(100)
    result = _compare(rows, [_entry("alice-film")])
    assert result is not None and result["people"] == 100


def test_requester_is_excluded_from_people_count():
    rows = _unique_fillers(100) + [_row("alice", [_entry("alice-film")])]
    result = _compare(rows, [_entry("alice-film")])
    assert result is not None and result["people"] == 100


def test_rows_with_wrong_status_or_year_are_not_compared():
    rows = _unique_fillers(99)
    rows.append(_row("bad-status", [_entry("x")], status="needs_rescrape"))
    rows.append(_row("bad-year", [_entry("y")], year=2025))
    assert _compare(rows, [_entry("alice-film")]) is None


def test_percentile_is_share_with_fewer_entries_and_caps_at_99():
    base = _unique_fillers(100, "fill", films_per_person=1)

    # 50 others have 2 entries, 50 others have 5 entries; alice has 4.
    rows = []
    for index in range(100):
        count = 2 if index < 50 else 5
        entries = [_entry(f"p{index}-{j}") for j in range(count)]
        rows.append(_row(f"p{index:04d}", entries))
    alice = [_entry(f"alice-{j}") for j in range(4)]
    result = _compare(rows, alice)
    assert result is not None
    assert result["people"] == 100
    assert result["percentile"] == 50

    top = [_entry(f"top-{j}") for j in range(10)]
    assert _compare(rows, top)["percentile"] == 99
    low = [_entry("low-0")]
    assert _compare(rows, low)["percentile"] == 0
    assert base  # silence unused


def test_percentile_ignores_self_when_requester_is_in_pool():
    rows = [_row("alice", [_entry(f"a-{j}") for j in range(4)])]
    for index in range(100):
        count = 2 if index < 50 else 5
        rows.append(_row(f"p{index:04d}", [_entry(f"p{index}-{j}") for j in range(count)]))
    result = _compare(rows, [_entry(f"a-{j}") for j in range(4)])
    assert result is not None and result["people"] == 100 and result["percentile"] == 50


def test_only_and_shared_biggest_overlap():
    rows = _unique_fillers(98, start=2)
    rows.append(_row("u000", [_entry("pair"), _entry("u000-film")]))
    rows.append(_row("u001", [_entry("pair"), _entry("trio")]))
    rows.append(_row("alice", [_entry("solo"), _entry("pair"), _entry("trio"), _entry("nobody-else")]))
    alice = [_entry("solo"), _entry("pair"), _entry("trio"), _entry("nobody-else")]
    result = _compare(rows, alice)
    assert result is not None
    assert result["people"] == 100
    assert result["only"] == ["solo", "nobody-else"]
    assert result["shared"] == {"count": 2, "slugs": ["pair", "trio"]}


def test_shared_is_null_when_nobody_overlaps_and_tie_is_deterministic():
    rows = _unique_fillers(100)
    result = _compare(rows, [_entry("lonely-film")])
    assert result is not None and result["shared"] is None

    rows = _unique_fillers(98, start=2)
    rows.append(_row("u001", [_entry("pair")]))
    rows.append(_row("u000", [_entry("pair")]))
    rows.append(_row("alice", [_entry("pair")]))
    first = _compare(rows, [_entry("pair")])
    second = _compare(rows, [_entry("pair")])
    assert first["shared"] == {"count": 1, "slugs": ["pair"]}
    assert first == second


def test_loved_and_missed_need_10_other_raters_and_1_point_gap():
    rows = _unique_fillers(90, start=10)
    for index in range(10):
        rows.append(_row(f"r{index:04d}", [_entry("loved-film", 3.5), _entry("missed-film", 3.5)]))
    rows.append(_row("alice", [_entry("loved-film", 5.0), _entry("missed-film", 2.0)]))
    alice = [_entry("loved-film", 5.0), _entry("missed-film", 2.0)]
    result = _compare(rows, alice)
    assert result is not None
    assert result["loved"] == {"slug": "loved-film", "you": 5.0, "them": 3.5, "raters": 10}
    assert result["missed"] == {"slug": "missed-film", "you": 2.0, "them": 3.5, "raters": 10}


def test_loved_requires_ten_raters_and_one_point_gap():
    # 9 other raters, a 2-point gap: not enough raters.
    rows = _unique_fillers(91, start=10)
    for index in range(9):
        rows.append(_row(f"r{index:04d}", [_entry("loved-film", 3.0)]))
    rows.append(_row("alice", [_entry("loved-film", 5.0)]))
    result = _compare(rows, [_entry("loved-film", 5.0)])
    assert result is not None and result["loved"] is None and result["missed"] is None

    # 10 other raters, 0.5 gap: below the 1.0 rule.
    rows = _unique_fillers(90, start=10)
    for index in range(10):
        rows.append(_row(f"r{index:04d}", [_entry("loved-film", 4.0)]))
    rows.append(_row("alice", [_entry("loved-film", 4.5)]))
    result = _compare(rows, [_entry("loved-film", 4.5)])
    assert result is not None and result["loved"] is None and result["missed"] is None


def test_self_rating_is_excluded_from_them_and_raters():
    # alice rates 5.0; ten others rate 3.5. If alice were included, them would be 3.64 with 11 raters.
    rows = _unique_fillers(90, start=10)
    for index in range(10):
        rows.append(_row(f"r{index:04d}", [_entry("loved-film", 3.5)]))
    rows.append(_row("alice", [_entry("loved-film", 5.0)]))
    result = _compare(rows, [_entry("loved-film", 5.0)])
    assert result["loved"]["raters"] == 10
    assert result["loved"]["them"] == 3.5


def test_biggest_gap_wins_and_tie_picks_slug_alphabetically():
    rows = _unique_fillers(90, start=10)
    for index in range(10):
        rows.append(_row(f"r{index:04d}", [
            _entry("zoom-film", 3.0),
            _entry("alpha-film", 3.0),
            _entry("mild-film", 4.0),
        ]))
    alice = [_entry("zoom-film", 4.5), _entry("alpha-film", 4.5), _entry("mild-film", 5.0)]
    rows.append(_row("alice", alice))
    result = _compare(rows, alice)
    assert result["loved"]["slug"] == "alpha-film"
    assert result["loved"]["them"] == 3.0


def test_compare_never_leaks_usernames_or_extra_fields():
    rows = _unique_fillers(98, start=2)
    rows.append(_row("u000", [_entry("pair"), _entry("their-film")]))
    rows.append(_row("u001", [_entry("pair")]))
    alice = [_entry("pair"), _entry("loved-film", 5.0)]
    rows.append(_row("alice", alice))
    for index in range(10):
        rows.append(_row(f"rater{index:04d}", [_entry("loved-film", 3.0)]))
    result = _compare(rows, alice)
    assert set(result) == {"people", "percentile", "only", "shared", "loved", "missed"}
    assert set(result["shared"]) == {"count", "slugs"}
    assert set(result["loved"]) == {"slug", "you", "them", "raters"}
    text = json.dumps(result)
    for name in ("u000", "u001", "rater0000", "alice"):
        assert name not in text


# --- cache and background build -------------------------------------------------


def test_failed_read_means_compare_null_never_an_error():
    _install([])  # clean state
    reset_compare_cache()
    assert asyncio.run(_refresh_with(None)) is False
    assert compare_for("alice", [_entry("x")], 2026) is None


async def _refresh_with(value):
    from unittest.mock import patch as _patch

    with _patch.object(year_compare, "_read_compare_aggregate", AsyncMock(return_value=value)):
        return await year_compare.refresh_compare_aggregate()


@pytest.mark.asyncio
async def test_aggregate_is_cached_and_expires_after_ttl():
    rows = _unique_fillers(100)
    calls = 0

    async def fake_read(year=2026):
        nonlocal calls
        calls += 1
        return build_compare_aggregate(rows, year)

    with patch.object(year_compare, "_read_compare_aggregate", side_effect=fake_read):
        assert await year_compare.refresh_compare_aggregate() is True
        assert compare_for("alice", [_entry("x")], 2026)["people"] == 100
        assert compare_for("alice", [_entry("x")], 2026)["people"] == 100
        assert calls == 1

        # Expire the snapshot; the next request gets None and starts one refresh.
        year_compare._built_at -= year_compare.TTL_SECONDS + 1
        assert compare_for("alice", [_entry("x")], 2026) is None
        assert year_compare._refresh_task is not None
        await year_compare._refresh_task
        assert calls == 2
        assert compare_for("alice", [_entry("x")], 2026)["people"] == 100


@pytest.mark.asyncio
async def test_expired_snapshot_is_dropped_when_refresh_read_fails():
    rows = _unique_fillers(100)
    with patch.object(year_compare, "_read_compare_aggregate", AsyncMock(return_value=build_compare_aggregate(rows))):
        assert await year_compare.refresh_compare_aggregate() is True
    year_compare._built_at -= year_compare.TTL_SECONDS + 1
    with patch.object(year_compare, "_read_compare_aggregate", AsyncMock(return_value=None)):
        assert await year_compare.refresh_compare_aggregate() is False
    assert compare_for("alice", [_entry("x")], 2026) is None


@pytest.mark.asyncio
async def test_request_does_not_wait_for_a_slow_full_table_read():
    rows = _unique_fillers(100)
    gate = asyncio.Event()
    started = asyncio.Event()

    async def slow_read(year=2026):
        started.set()
        await gate.wait()
        return build_compare_aggregate(rows, year)

    reset_compare_cache()
    with patch.object(year_compare, "_read_compare_aggregate", side_effect=slow_read):
        assert compare_for("alice", [_entry("x")], 2026) is None
        await asyncio.wait_for(started.wait(), timeout=1)
        assert year_compare._refresh_task is not None and not year_compare._refresh_task.done()
        gate.set()
        await asyncio.wait_for(year_compare._refresh_task, timeout=1)
        result = compare_for("alice", [_entry("x")], 2026)
        assert result is not None and result["people"] == 100


@pytest.mark.asyncio
async def test_failed_refresh_waits_before_trying_again():
    reset_compare_cache()
    calls = 0

    async def failing_read(year=2026):
        nonlocal calls
        calls += 1
        return None

    with patch.object(year_compare, "_read_compare_aggregate", side_effect=failing_read):
        assert await year_compare.refresh_compare_aggregate() is False
        assert compare_for("alice", [_entry("x")], 2026) is None
        assert year_compare._refresh_task is None
        assert calls == 1


def test_other_year_has_no_compare():
    rows = _unique_fillers(100)
    _install(rows)
    assert compare_for("alice", [_entry("x")], 2025) is None


# --- route integration ----------------------------------------------------------


@pytest.fixture
async def client(monkeypatch):
    reset_ready_cache()
    reset_rate_limits()
    reset_compare_cache()
    monkeypatch.setattr("app.services.diary_year.load_stored_year", lambda *_a: None)
    with patch.object(type(settings), "supabase_enabled", new_callable=PropertyMock, return_value=True):
        async with AsyncClient(transport=ASGITransport(app=create_app()), base_url="https://test") as value:
            yield value
    reset_compare_cache()
    reset_ready_cache()
    reset_rate_limits()


def _route_rows() -> list[dict]:
    rows = _unique_fillers(90)
    alice = [_entry("solo"), _entry("loved-film", 5.0)]
    rows.append(_row("alice", alice))
    for index in range(10):
        rows.append(_row(f"rater{index:04d}", [_entry("loved-film", 3.0)]))
    return rows


def _dispatcher(pool_rows: list[dict], pool_calls: list[int] | None = None, fail_pool: bool = False, slow: asyncio.Event | None = None):
    async def fake_select_strict(table: str, params: dict[str, str]):
        if table == "year_wrapped" and params.get("username") == "eq.alice":
            return [_row("alice", [_entry("solo"), _entry("loved-film", 5.0)])]
        if table == "films":
            return []
        if table == "year_wrapped" and params.get("status") == "eq.ok":
            if pool_calls is not None:
                pool_calls.append(1)
            if slow is not None:
                await slow.wait()
            if fail_pool:
                return None
            offset = int(params.get("offset") or 0)
            page = int(params.get("limit") or 1000)
            return pool_rows[offset:offset + page]
        return []

    return fake_select_strict


@pytest.mark.asyncio
async def test_route_returns_compare_once_background_build_finishes(client, monkeypatch):
    pool_calls: list[int] = []
    monkeypatch.setattr(supabase_ops, "select_strict", AsyncMock(side_effect=_dispatcher(_route_rows(), pool_calls)))
    first = await client.get("/api/year-wrapped", params={"username": "alice"})
    assert first.status_code == 200
    body = first.json()
    assert body["state"] == "ready" and "compare" in body
    await asyncio.wait_for(year_compare._refresh_task, timeout=1)

    second = await client.get("/api/year-wrapped", params={"username": "alice"})
    assert second.status_code == 200
    compare = second.json()["compare"]
    assert compare["people"] == 100
    assert compare["only"] == ["solo"]
    assert compare["loved"] == {"slug": "loved-film", "you": 5.0, "them": 3.0, "raters": 10}
    assert "rater0000" not in json.dumps(compare) and "u0000" not in json.dumps(compare)

    calls_after_build = len(pool_calls)
    third = await client.get("/api/year-wrapped", params={"username": "alice"})
    assert third.json()["compare"] == compare
    assert len(pool_calls) == calls_after_build


@pytest.mark.asyncio
async def test_route_failed_pool_read_keeps_request_ok_and_compare_null(client, monkeypatch):
    monkeypatch.setattr(supabase_ops, "select_strict", AsyncMock(side_effect=_dispatcher([], fail_pool=True)))
    response = await client.get("/api/year-wrapped", params={"username": "alice"})
    assert response.status_code == 200 and response.json()["state"] == "ready"
    await asyncio.wait_for(year_compare._refresh_task, timeout=1)
    again = await client.get("/api/year-wrapped", params={"username": "alice"})
    assert again.status_code == 200 and again.json()["compare"] is None


@pytest.mark.asyncio
async def test_route_does_not_wait_for_slow_pool_read(client, monkeypatch):
    gate = asyncio.Event()
    monkeypatch.setattr(supabase_ops, "select_strict", AsyncMock(side_effect=_dispatcher(_route_rows(), slow=gate)))
    response = await asyncio.wait_for(client.get("/api/year-wrapped", params={"username": "alice"}), timeout=1)
    assert response.status_code == 200 and response.json()["compare"] is None
    gate.set()
    await asyncio.wait_for(year_compare._refresh_task, timeout=1)
    again = await client.get("/api/year-wrapped", params={"username": "alice"})
    assert again.json()["compare"]["people"] == 100


@pytest.mark.asyncio
async def test_route_being_prepared_has_null_compare(client, monkeypatch):
    monkeypatch.setattr(supabase_ops, "select_strict", AsyncMock(return_value=[]))
    response = await client.get("/api/year-wrapped", params={"username": "nobody"})
    assert response.status_code == 200 and response.json()["state"] == "being_prepared"
    assert response.json()["compare"] is None


@pytest.mark.asyncio
async def test_pool_read_pages_until_short_page(monkeypatch):
    rows = _unique_fillers(3)
    pages = [rows[:2], rows[2:]]
    calls: list[int] = []

    async def fake_select_strict(table, params):
        calls.append(int(params.get("offset") or 0))
        return pages.pop(0)

    monkeypatch.setattr(supabase_ops, "select_strict", fake_select_strict)
    with patch.object(type(settings), "supabase_enabled", new_callable=PropertyMock, return_value=True):
        aggregate = await year_compare._read_compare_aggregate(2026, page_size=2)
    assert aggregate is not None and len(aggregate.usernames) == 3
    assert calls == [0, 2]
