"""compare block: contract rules, stored-block route, precompute script, no leaks."""

from __future__ import annotations

import asyncio
import json
from unittest.mock import AsyncMock, PropertyMock, patch

import pytest
from httpx import ASGITransport, AsyncClient

from app import supabase_ops
from app.config import settings
from app.main import create_app
from app.routes.diary_year import reset_ready_cache
from app.security import reset_rate_limits
from app.services.year_compare import (
    build_compare_aggregate,
    compute_compare,
    plan_compares,
    stored_compare,
)
from app.services.year_store import apply_wrap_result
from scripts.compute_year_compare import (
    apply_compare_to_row,
    commit_compares,
    main as script_main,
)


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
        "stats": {"entry_count": len(entries)},
    }


def _unique_fillers(count: int, prefix: str = "u", films_per_person: int = 1, start: int = 0) -> list[dict]:
    rows = []
    for index in range(start, start + count):
        name = f"{prefix}{index:04d}"
        entries = [_entry(f"{name}-film-{j}") for j in range(films_per_person)]
        rows.append(_row(name, entries))
    return rows


def _compare(rows: list[dict], requester_entries: list[dict], requester: str = "alice") -> dict | None:
    return compute_compare(build_compare_aggregate(rows), requester, requester_entries)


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


def test_plan_compares_builds_one_snapshot_for_every_payload_row():
    rows = _unique_fillers(100)
    rows.append(_row("alice", [_entry("solo"), _entry("loved-film", 5.0)]))
    rows.append({"username": "no-payload", "year": 2026, "status": "failed", "payload": None})
    pool_size, comparisons = plan_compares(rows, 2026)
    assert pool_size == 101
    assert "no-payload" not in comparisons
    assert comparisons["alice"]["people"] == 100
    assert comparisons["u0000"]["people"] == 100
    assert set(comparisons["alice"]) == {"people", "percentile", "only", "shared", "loved", "missed"}


# --- stored block and route -----------------------------------------------------


SAMPLE_COMPARE = {
    "people": 120,
    "percentile": 80,
    "only": ["solo-film"],
    "shared": {"count": 1, "slugs": ["pair"]},
    "loved": {"slug": "loved-film", "you": 5.0, "them": 3.5, "raters": 12},
    "missed": None,
}


def test_stored_compare_reads_payload_stats_only():
    assert stored_compare({"stats": {"compare": SAMPLE_COMPARE}}) == SAMPLE_COMPARE
    assert stored_compare({"stats": {"compare": None}}) is None
    assert stored_compare({"stats": {}}) is None
    assert stored_compare({"stats": {"compare": "bad"}}) is None
    assert stored_compare({}) is None


@pytest.fixture
async def client(monkeypatch):
    reset_ready_cache()
    reset_rate_limits()
    monkeypatch.setattr("app.services.diary_year.load_stored_year", lambda *_a: None)
    with patch.object(type(settings), "supabase_enabled", new_callable=PropertyMock, return_value=True):
        async with AsyncClient(transport=ASGITransport(app=create_app()), base_url="https://test") as value:
            yield value
    reset_ready_cache()
    reset_rate_limits()


def _alice_row(with_compare: bool) -> dict:
    row = _row("alice", [_entry("solo"), _entry("loved-film", 5.0)])
    if with_compare:
        row["payload"]["stats"]["compare"] = SAMPLE_COMPARE
        row["stats"]["compare"] = SAMPLE_COMPARE
    return row


def _route_dispatcher(row: dict, calls: list[tuple[str, dict[str, str]]]):
    async def fake_select_strict(table: str, params: dict[str, str]):
        calls.append((table, dict(params)))
        if table == "year_wrapped" and params.get("username") == "eq.alice":
            return [row]
        if table == "films":
            return []
        return []

    return fake_select_strict


@pytest.mark.asyncio
async def test_route_returns_stored_compare_without_extra_reads(client, monkeypatch):
    calls: list[tuple[str, dict[str, str]]] = []
    monkeypatch.setattr(supabase_ops, "select_strict", AsyncMock(side_effect=_route_dispatcher(_alice_row(True), calls)))
    response = await client.get("/api/year-wrapped", params={"username": "alice"})
    assert response.status_code == 200 and response.json()["state"] == "ready"
    assert response.json()["compare"] == SAMPLE_COMPARE
    # Only the user's own row and the films catalog are read; no pool scan.
    assert all("status" not in params for _table, params in calls)
    assert not any(table == "year_wrapped" and "status" in params for table, params in calls)
    first_count = len(calls)
    again = await client.get("/api/year-wrapped", params={"username": "alice"})
    assert again.json()["compare"] == SAMPLE_COMPARE
    assert len(calls) == first_count


@pytest.mark.asyncio
async def test_route_without_stored_compare_returns_null(client, monkeypatch):
    calls: list[tuple[str, dict[str, str]]] = []
    monkeypatch.setattr(supabase_ops, "select_strict", AsyncMock(side_effect=_route_dispatcher(_alice_row(False), calls)))
    response = await client.get("/api/year-wrapped", params={"username": "alice"})
    assert response.status_code == 200 and response.json()["compare"] is None


@pytest.mark.asyncio
async def test_route_being_prepared_has_null_compare(client, monkeypatch):
    monkeypatch.setattr(supabase_ops, "select_strict", AsyncMock(return_value=[]))
    response = await client.get("/api/year-wrapped", params={"username": "nobody"})
    assert response.status_code == 200 and response.json()["state"] == "being_prepared"
    assert response.json()["compare"] is None


# --- precompute script ----------------------------------------------------------


def test_apply_compare_to_row_writes_both_stats_and_payload_stats():
    row = _row("alice", [_entry("solo")])
    updated = apply_compare_to_row(row, SAMPLE_COMPARE)
    assert updated["stats"]["compare"] == SAMPLE_COMPARE
    assert updated["payload"]["stats"]["compare"] == SAMPLE_COMPARE
    assert updated["stats"]["entry_count"] == 1
    assert updated["payload"]["stats"]["entry_count"] == 1
    assert "compare" not in row["stats"]
    # Deep copies: editing the source block later must not change the row.
    SAMPLE_COMPARE["only"].append("mutated")
    assert updated["stats"]["compare"]["only"] == ["solo-film"]
    SAMPLE_COMPARE["only"].remove("mutated")


@pytest.mark.asyncio
async def test_commit_writes_exactly_one_patch_per_row(monkeypatch):
    rows = _unique_fillers(100)
    alice_entries = [_entry("solo"), _entry("loved-film", 5.0)]
    rows.append(_row("alice", alice_entries))
    _pool, comparisons = plan_compares(rows, 2026)
    calls: list[tuple[str, dict[str, str], dict]] = []

    async def fake_update(table: str, match: dict[str, str], values: dict):
        calls.append((table, dict(match), values))
        return True

    monkeypatch.setattr(supabase_ops, "update", fake_update)
    written = await commit_compares(2026, rows, comparisons)
    assert written == 101 == len(comparisons) == len(calls)
    seen_users = set()
    for table, match, values in calls:
        assert table == "year_wrapped"
        assert match["year"] == "eq.2026"
        assert match["username"].startswith("eq.")
        assert match["username"][3:] not in seen_users
        seen_users.add(match["username"][3:])
        assert values["stats"]["compare"] == values["payload"]["stats"]["compare"]
        assert values["stats"]["entry_count"] >= 1
    alice_call = next(item for item in calls if item[1]["username"] == "eq.alice")
    assert alice_call[2]["payload"]["stats"]["compare"]["only"] == ["solo", "loved-film"]


@pytest.mark.asyncio
async def test_commit_stops_and_reports_on_failed_update(monkeypatch):
    rows = [_row("alice", [_entry("solo")])]
    rows[0]["stats"] = {"entry_count": 1}
    comparisons = {"alice": SAMPLE_COMPARE}

    async def failing_update(table, match, values):
        return False

    monkeypatch.setattr(supabase_ops, "update", failing_update)
    assert await commit_compares(2026, rows, comparisons) == -1


def test_script_dry_run_writes_nothing_and_commit_refuses_local_dir(tmp_path, monkeypatch, capsys):
    rows = _unique_fillers(100)
    rows.append(_row("alice", [_entry("solo")]))
    for row in rows:
        (tmp_path / f"{row['username']}.json").write_text(json.dumps(row["payload"]), encoding="utf-8")
    update = AsyncMock(return_value=True)
    monkeypatch.setattr(supabase_ops, "update", update)

    assert script_main(["--year", "2026", "--from-dir", str(tmp_path)]) == 0
    out = capsys.readouterr().out
    assert "dry-run: nothing written" in out and "bytes_read " in out and "pool 101" in out
    update.assert_not_called()

    assert script_main(["--year", "2026", "--from-dir", str(tmp_path), "--commit"]) == 2
    update.assert_not_called()


def test_script_commit_refuses_when_read_fails(monkeypatch, capsys):
    async def failed_read(year, page_size=200):
        return None, 0

    monkeypatch.setattr("scripts.compute_year_compare.load_year_rows", failed_read)
    update = AsyncMock(return_value=True)
    monkeypatch.setattr(supabase_ops, "update", update)
    assert script_main(["--year", "2026", "--commit"]) == 2
    assert "could not read year_wrapped" in capsys.readouterr().out
    update.assert_not_called()


def test_a_new_good_diary_drops_any_compare_block():
    old_block = {"people": 100, "percentile": 50, "only": [], "shared": None, "loved": None, "missed": None}
    previous = _row("alice", [_entry("old-film", 4.0)])
    previous["stats"]["compare"] = old_block
    previous["payload"]["stats"]["compare"] = old_block
    new_payload = {
        "ok": True,
        "username": "alice",
        "year": 2026,
        "entries": [_entry("new-film", 3.5)],
        "stats": {"entry_count": 1, "compare": old_block},  # stale block in an imported file
    }
    attempt = {
        "username": "alice",
        "year": 2026,
        "detail_status": "ok",
        "payload": new_payload,
        "stats": new_payload["stats"],
        "entry_count": 1,
        "source": "diary_html",
        "last_error": None,
    }
    stored = apply_wrap_result(previous, attempt)
    assert "compare" not in stored["payload"]["stats"]
    assert "compare" not in stored["stats"]
    assert stored["payload"]["entries"][0]["slug"] == "new-film"
