"""compare block: contract rules, stored-block route, precompute script, no leaks."""

from __future__ import annotations

import asyncio
import copy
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
    alice_entries = [_entry("alice-film")]
    rows = _unique_fillers(99) + [_row("alice", alice_entries)]  # 99 other people
    assert _compare(rows, alice_entries) is None

    rows = _unique_fillers(100) + [_row("alice", alice_entries)]
    result = _compare(rows, alice_entries)
    assert result is not None and result["people"] == 100


def test_non_pool_row_never_gets_a_compare_block():
    rows = _unique_fillers(100)  # alice is not in the pool
    assert _compare(rows, [_entry("alice-film")]) is None

    other = _row("needs", [_entry("their-film")], status="needs_rescrape")
    pool_size, comparisons = plan_compares(rows + [other], 2026)
    assert pool_size == 100
    assert "needs" not in comparisons
    assert all(value is None for value in comparisons.values())  # 100 pool -> 99 others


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
    others = []
    for index in range(100):
        count = 2 if index < 50 else 5
        entries = [_entry(f"p{index}-{j}") for j in range(count)]
        others.append(_row(f"p{index:04d}", entries))

    def compare_alice(entries):
        return _compare(others + [_row("alice", entries)], entries)

    result = compare_alice([_entry(f"alice-{j}") for j in range(4)])
    assert result is not None
    assert result["people"] == 100
    assert result["percentile"] == 50
    assert compare_alice([_entry(f"top-{j}") for j in range(10)])["percentile"] == 99
    assert compare_alice([_entry("low-0")])["percentile"] == 0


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
    rows = _unique_fillers(100) + [_row("alice", [_entry("lonely-film")])]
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


def test_plan_compares_builds_one_snapshot_for_pool_rows_only():
    rows = _unique_fillers(100)
    rows.append(_row("alice", [_entry("solo"), _entry("loved-film", 5.0)]))
    rows.append({"username": "no-payload", "year": 2026, "status": "failed", "payload": None})
    rows.append(_row("needs", [_entry("their-film")], status="needs_rescrape"))
    pool_size, comparisons = plan_compares(rows, 2026)
    assert pool_size == 101
    assert "no-payload" not in comparisons
    assert "needs" not in comparisons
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


def _alice_row() -> dict:
    return _row("alice", [_entry("solo"), _entry("loved-film", 5.0)])


def _route_dispatcher(row: dict, calls: list[tuple[str, dict[str, str]]], compare_box: dict):
    async def fake_select_strict(table: str, params: dict[str, str]):
        calls.append((table, dict(params)))
        if table == "year_wrapped" and "stats->compare" in params.get("select", ""):
            return [{"compare": copy.deepcopy(compare_box["value"])}]
        if table == "year_wrapped" and params.get("username") == "eq.alice":
            return [copy.deepcopy(row)]
        if table == "films":
            return []
        return []

    return fake_select_strict


@pytest.mark.asyncio
async def test_route_returns_fresh_compare_without_full_pool_read(client, monkeypatch):
    calls: list[tuple[str, dict[str, str]]] = []
    compare_box = {"value": SAMPLE_COMPARE}
    monkeypatch.setattr(
        supabase_ops, "select_strict", AsyncMock(side_effect=_route_dispatcher(_alice_row(), calls, compare_box))
    )
    response = await client.get("/api/year-wrapped", params={"username": "alice"})
    assert response.status_code == 200 and response.json()["state"] == "ready"
    assert response.json()["compare"] == SAMPLE_COMPARE
    assert response.headers["cache-control"] == "no-store"
    # Every year_wrapped read is one user row or one compare lookup, never a pool scan.
    for table, params in calls:
        if table == "year_wrapped":
            assert params.get("username") == "eq.alice" and params.get("limit") == "1"
    assert any("stats->compare" in params.get("select", "") for table, params in calls if table == "year_wrapped")
    # compare rides at the top level only; the served payload keeps no cached copy.
    assert "compare" not in response.json()["stats"]


@pytest.mark.asyncio
async def test_route_serves_new_compare_after_commit_despite_ready_cache(client, monkeypatch):
    calls: list[tuple[str, dict[str, str]]] = []
    compare_box = {"value": None}
    monkeypatch.setattr(
        supabase_ops, "select_strict", AsyncMock(side_effect=_route_dispatcher(_alice_row(), calls, compare_box))
    )
    first = await client.get("/api/year-wrapped", params={"username": "alice"})
    assert first.status_code == 200 and first.json()["compare"] is None
    payload_reads = sum(
        1 for table, params in calls
        if table == "year_wrapped" and "stats->compare" not in params.get("select", "")
    )

    compare_box["value"] = SAMPLE_COMPARE  # what --commit writes
    second = await client.get("/api/year-wrapped", params={"username": "alice"})
    assert second.json()["compare"] == SAMPLE_COMPARE
    assert sum(
        1 for table, params in calls
        if table == "year_wrapped" and "stats->compare" not in params.get("select", "")
    ) == payload_reads  # base payload stayed cached
    assert second.headers["cache-control"] == "no-store"


@pytest.mark.asyncio
async def test_route_without_stored_compare_returns_null(client, monkeypatch):
    calls: list[tuple[str, dict[str, str]]] = []
    compare_box = {"value": None}
    monkeypatch.setattr(
        supabase_ops, "select_strict", AsyncMock(side_effect=_route_dispatcher(_alice_row(), calls, compare_box))
    )
    response = await client.get("/api/year-wrapped", params={"username": "alice"})
    assert response.status_code == 200 and response.json()["compare"] is None


@pytest.mark.asyncio
async def test_route_being_prepared_has_null_compare(client, monkeypatch):
    monkeypatch.setattr(supabase_ops, "select_strict", AsyncMock(return_value=[]))
    response = await client.get("/api/year-wrapped", params={"username": "nobody"})
    assert response.status_code == 200 and response.json()["state"] == "being_prepared"
    assert response.json()["compare"] is None


# --- precompute script ----------------------------------------------------------


def test_apply_compare_to_row_writes_stats_only_and_keeps_payload():
    row = _row("alice", [_entry("solo")])
    original_payload = copy.deepcopy(row["payload"])
    updated = apply_compare_to_row(row, SAMPLE_COMPARE)
    assert updated["stats"]["compare"] == SAMPLE_COMPARE
    assert updated["payload"] == original_payload
    assert "compare" not in updated["payload"]["stats"]
    assert updated["stats"]["entry_count"] == 1
    assert "compare" not in row["stats"]
    SAMPLE_COMPARE["only"].append("mutated")
    assert updated["stats"]["compare"]["only"] == ["solo-film"]
    SAMPLE_COMPARE["only"].remove("mutated")


def _commit_rows(count: int = 101) -> list[dict]:
    rows = _unique_fillers(count - 1)
    for index, row in enumerate(rows):
        row["generated_at"] = f"2026-12-30T00:00:{index % 60:02d}Z"
    alice = _row("alice", [_entry("solo"), _entry("loved-film", 5.0)])
    alice["generated_at"] = "2026-12-30T01:00:00Z"
    rows.append(alice)
    return rows


@pytest.mark.asyncio
async def test_commit_writes_stats_only_one_patch_per_row_with_generated_at(monkeypatch):
    rows = _commit_rows()
    _pool, comparisons = plan_compares(rows, 2026)
    calls: list[tuple[str, dict[str, str], dict]] = []

    async def fake_update(table: str, match: dict[str, str], values: dict):
        calls.append((table, dict(match), values))
        return True

    monkeypatch.setattr(supabase_ops, "update", fake_update)
    written = await commit_compares(2026, rows, comparisons, retry_delays=())
    assert written == 101 == len(comparisons) == len(calls)
    seen_users = set()
    for table, match, values in calls:
        assert table == "year_wrapped"
        assert match["year"] == "eq.2026"
        assert match["username"].startswith("eq.")
        assert match["generated_at"].startswith("eq.2026-12-30T")
        assert match["username"][3:] not in seen_users
        seen_users.add(match["username"][3:])
        assert set(values) == {"stats"}
        assert "compare" in values["stats"]
        assert values["stats"]["entry_count"] >= 1
    alice_call = next(item for item in calls if item[1]["username"] == "eq.alice")
    assert alice_call[2]["stats"]["compare"]["only"] == ["solo", "loved-film"]


@pytest.mark.asyncio
async def test_commit_retries_failed_and_zero_row_writes_then_reports(monkeypatch, capsys):
    rows = []
    for name in ("alice", "bob", "cam"):
        row = _row(name, [_entry(f"{name}-film")])
        row["generated_at"] = f"2026-12-30T00:00:0{len(rows)}Z"
        rows.append(row)
    comparisons = {"alice": SAMPLE_COMPARE, "bob": SAMPLE_COMPARE, "cam": SAMPLE_COMPARE}
    attempts: dict[str, int] = {name: 0 for name in comparisons}

    async def flaky_update(table: str, match: dict[str, str], values: dict):
        name = match["username"][3:]
        attempts[name] += 1
        if name == "alice":
            return attempts[name] >= 3  # fails twice, then succeeds
        if name == "bob":
            return False  # zero rows matched every time
        return True

    monkeypatch.setattr(supabase_ops, "update", flaky_update)
    written = await commit_compares(2026, rows, comparisons, retry_delays=(0, 0, 0))
    assert written == -1
    assert attempts["alice"] == 3 and attempts["bob"] == 4 and attempts["cam"] == 1
    out = capsys.readouterr().out
    assert "update failed at row" in out and "failed 1 of 3 row(s), wrote 2" in out
    for name in comparisons:
        assert name not in out


@pytest.mark.asyncio
async def test_commit_reports_exception_text_without_username(monkeypatch, capsys):
    rows = [_row("alice", [_entry("solo")])]
    rows[0]["generated_at"] = "2026-12-30T01:00:00Z"

    async def broken_update(table, match, values):
        raise RuntimeError("database said no")

    monkeypatch.setattr(supabase_ops, "update", broken_update)
    written = await commit_compares(2026, rows, {"alice": SAMPLE_COMPARE}, retry_delays=(0,))
    assert written == -1
    out = capsys.readouterr().out
    assert "RuntimeError: database said no" in out
    assert "alice" not in out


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


def test_script_commit_reports_failure_and_exits_nonzero(monkeypatch, capsys):
    row = _row("alice", [_entry("solo")])
    row["generated_at"] = "2026-12-30T01:00:00Z"

    async def fake_read(year, page_size=200):
        return [row], 1234

    async def no_sleep(_seconds):
        return None

    monkeypatch.setattr("scripts.compute_year_compare.load_year_rows", fake_read)
    monkeypatch.setattr("scripts.compute_year_compare.asyncio.sleep", no_sleep)
    update = AsyncMock(return_value=False)
    monkeypatch.setattr(supabase_ops, "update", update)
    with patch.object(type(settings), "supabase_enabled", new_callable=PropertyMock, return_value=True):
        assert script_main(["--year", "2026", "--commit"]) == 1
    out = capsys.readouterr().out
    assert "update failed at row 1" in out and "commit incomplete" in out
    assert update.await_count == 4  # first try plus 3 retries
    assert "alice" not in out


def test_script_commit_success_writes_only_stats(monkeypatch, capsys):
    row = _row("alice", [_entry("solo")])
    row["generated_at"] = "2026-12-30T01:00:00Z"

    async def fake_read(year, page_size=200):
        return [row], 1234

    calls = []

    async def fake_update(table, match, values):
        calls.append((table, match, values))
        return True

    monkeypatch.setattr("scripts.compute_year_compare.load_year_rows", fake_read)
    monkeypatch.setattr(supabase_ops, "update", fake_update)
    with patch.object(type(settings), "supabase_enabled", new_callable=PropertyMock, return_value=True):
        assert script_main(["--year", "2026", "--commit"]) == 0
    out = capsys.readouterr().out
    assert "wrote compare on 1 row(s)" in out
    assert len(calls) == 1 and set(calls[0][2]) == {"stats"}
    assert calls[0][1]["generated_at"] == "eq.2026-12-30T01:00:00Z"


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


@pytest.mark.asyncio
async def test_supabase_update_requires_exactly_one_represented_row(monkeypatch):
    class Resp:
        def __init__(self, body):
            self._body = body

        def raise_for_status(self):
            return None

        def json(self):
            return self._body

    seen = []

    class Client:
        def __init__(self, body):
            self.body = body

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            return None

        async def patch(self, url, headers=None, params=None, json=None):
            seen.append(headers["Prefer"])
            return Resp(self.body)

    with patch.object(type(settings), "supabase_enabled", new_callable=PropertyMock, return_value=True):
        for body, expected in (([{"username": "a"}], True), ([], False), ([{"username": "a"}, {"username": "b"}], False)):
            monkeypatch.setattr(supabase_ops, "_client", AsyncMock(return_value=Client(body)))
            assert await supabase_ops.update("year_wrapped", {"username": "eq.a"}, {"stats": {}}) is expected
    assert seen == ["return=representation"] * 3


def test_identical_restore_keeps_compare_block():
    block = {"people": 100, "percentile": 50, "only": ["solo"], "shared": None, "loved": None, "missed": None}
    previous = _row("alice", [_entry("solo", 4.0), _entry("heat", 5.0)])
    previous["stats"]["compare"] = copy.deepcopy(block)
    previous["payload"]["stats"]["compare"] = copy.deepcopy(block)
    new_payload = {
        "ok": True,
        "username": "alice",
        "year": 2026,
        "entries": [_entry("solo", 4.0), _entry("heat", 5.0)],
        "stats": {"entry_count": 2},
    }
    new_payload["entries"][0]["poster_url"] = "https://example/poster.jpg"  # metadata change only
    attempt = {
        "username": "alice",
        "year": 2026,
        "detail_status": "ok",
        "payload": new_payload,
        "stats": new_payload["stats"],
        "entry_count": 2,
        "source": "diary_html",
        "last_error": None,
    }
    stored = apply_wrap_result(previous, attempt)
    assert stored["stats"]["compare"] == block
    assert stored["payload"]["stats"]["compare"] == block
    assert stored["status"] == "ok"


def test_changed_diary_or_non_ok_status_drops_compare_block():
    block = {"people": 100, "percentile": 50, "only": [], "shared": None, "loved": None, "missed": None}
    previous = _row("alice", [_entry("solo", 4.0)])
    previous["stats"]["compare"] = copy.deepcopy(block)
    previous["payload"]["stats"]["compare"] = copy.deepcopy(block)
    changed_payload = {
        "ok": True,
        "username": "alice",
        "year": 2026,
        "entries": [_entry("solo", 3.5)],
        "stats": {"entry_count": 1},
    }
    changed = apply_wrap_result(previous, {
        "username": "alice", "year": 2026, "detail_status": "ok",
        "payload": changed_payload, "stats": changed_payload["stats"],
        "entry_count": 1, "source": "diary_html", "last_error": None,
    })
    assert "compare" not in changed["stats"]
    assert "compare" not in changed["payload"]["stats"]

    flagged_payload = copy.deepcopy(changed_payload)
    flagged_payload["needs_rescrape"] = True
    flagged = apply_wrap_result(previous, {
        "username": "alice", "year": 2026, "detail_status": "needs_rescrape",
        "payload": flagged_payload, "stats": flagged_payload["stats"],
        "entry_count": 1, "source": "diary_html", "last_error": None,
    })
    assert flagged["status"] == "needs_rescrape"
    assert "compare" not in flagged["stats"]
    assert "compare" not in flagged["payload"]["stats"]
