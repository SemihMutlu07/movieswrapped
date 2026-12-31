"""Admin wraps loader: pagination, summary, normalization, honest failures."""

from __future__ import annotations

from datetime import datetime, timezone
from unittest.mock import PropertyMock, patch

import pytest

from app import supabase_ops
from app.config import settings
from app.services import admin_wraps

NOW = datetime(2026, 12, 31, 0, 12, tzinfo=timezone.utc)  # 03:12 in Istanbul


@pytest.fixture
def supabase_on():
    with patch.object(type(settings), "supabase_enabled", new_callable=PropertyMock, return_value=True):
        yield


@pytest.fixture
def supabase_off():
    with patch.object(type(settings), "supabase_enabled", new_callable=PropertyMock, return_value=False):
        yield


def _row(username, status="ok", entry_count=10, **extra):
    row = {
        "username": username,
        "year": 2026,
        "status": status,
        "entry_count": entry_count,
        "source": "diary",
        "generated_at": "2026-12-20T10:00:00+00:00",
        "last_error": None,
        "stats": {"average_rating": 3.5},
    }
    row.update(extra)
    return row


async def test_paginates_past_1000_rows(monkeypatch, supabase_on):
    rows = [_row(f"user{i:04d}") for i in range(2345)]
    calls = []

    async def select_strict(table, params):
        calls.append((table, params))
        offset = int(params["offset"])
        limit = int(params["limit"])
        return rows[offset:offset + limit]

    monkeypatch.setattr(supabase_ops, "select_strict", select_strict)
    result = await admin_wraps.load_admin_wraps(2026, now=NOW)

    assert result["ok"] is True
    assert len(result["wraps"]) == 2345
    assert result["summary"]["total"] == 2345
    assert [c[1]["offset"] for c in calls] == ["0", "1000", "2000"]
    assert all(c[1]["limit"] == "1000" and c[1]["year"] == "eq.2026" for c in calls)
    assert result["updated"] == "31 Dec, 03:12"


async def test_summary_counts_and_average(monkeypatch, supabase_on):
    rows = [
        _row("a", "ok", 10, stats={"average_rating": 4}),
        _row("b", "ok", 20, stats={"average_rating": 2.5}),
        _row("c", "needs_rescrape", 30),
        _row("d", "empty", 0),
        _row("e", "private", 0),
        _row("f", "failed", 5, last_error="boom"),
        _row("g", "partial", 1),
    ]

    async def select_strict(table, params):
        return rows if params["offset"] == "0" else []

    monkeypatch.setattr(supabase_ops, "select_strict", select_strict)
    result = await admin_wraps.load_admin_wraps(2026, now=NOW)

    assert result["summary"] == {
        "total": 7, "ok": 2, "needs_rescrape": 1, "empty": 1,
        "private": 1, "failed": 1, "other": 1, "avg_films": round(66 / 7, 1),
    }
    assert result["ok"] is True


async def test_normalizes_labels_rating_and_error(monkeypatch, supabase_on):
    rows = [
        _row("zed", "ok", "12", stats={"average_rating": "4.2"}),
        _row("amy", "needs_rescrape", 3, stats={"average_rating": 3.75}, last_error="scrape failed"),
        _row("amy2", "private_or_missing", 0, stats=None, last_error=None),
        _row("amy3", "empty_year", 0),
    ]

    async def select_strict(table, params):
        return rows

    monkeypatch.setattr(supabase_ops, "select_strict", select_strict)
    result = await admin_wraps.load_admin_wraps(2026, now=NOW)
    wraps = {w["username"]: w for w in result["wraps"]}

    assert [w["username"] for w in result["wraps"]] == ["amy", "amy2", "amy3", "zed"]
    assert wraps["zed"]["films"] == 12 and wraps["zed"]["rating"] is None
    assert wraps["amy"]["status_key"] == "warn" and wraps["amy"]["status_label"] == "Needs rescrape"
    assert wraps["amy"]["rating"] == 3.75 and wraps["amy"]["error"] == "scrape failed"
    assert wraps["amy2"]["status_key"] == "muted" and wraps["amy2"]["status_label"] == "Private"
    assert wraps["amy3"]["status_key"] == "muted" and wraps["amy3"]["status_label"] == "Empty year"
    assert wraps["amy2"]["filter_status"] == "private" and wraps["amy3"]["filter_status"] == "empty"
    assert set(wraps["zed"]) == {
        "username", "status", "filter_status", "status_key", "status_label", "source",
        "films", "rating", "generated_at", "error",
    }
    assert all("email" not in str(k).lower() and "secret" not in str(k).lower() for w in result["wraps"] for k in w)
    assert all("email" not in params["select"] for params in [
        {"select": admin_wraps.COLUMNS},
    ])


async def test_failed_read_returns_ok_false_with_empty_structures(monkeypatch, supabase_on):
    calls = 0

    async def select_strict(table, params):
        nonlocal calls
        calls += 1
        if calls == 1:
            return [_row(f"u{i}") for i in range(1000)]
        return None

    monkeypatch.setattr(supabase_ops, "select_strict", select_strict)
    result = await admin_wraps.load_admin_wraps(2026, now=NOW)

    assert result["ok"] is False
    assert result["wraps"] == []
    assert result["summary"] == {
        "total": 0, "ok": 0, "needs_rescrape": 0, "empty": 0,
        "private": 0, "failed": 0, "other": 0, "avg_films": None,
    }
    assert result["updated"] == "31 Dec, 03:12"


async def test_disabled_supabase_returns_ok_false_without_reading(monkeypatch, supabase_off):
    async def select_strict(table, params):
        raise AssertionError("should not read when Supabase is disabled")

    monkeypatch.setattr(supabase_ops, "select_strict", select_strict)
    result = await admin_wraps.load_admin_wraps(2026, now=NOW)

    assert result["ok"] is False
    assert result["wraps"] == []
    assert result["summary"]["total"] == 0
