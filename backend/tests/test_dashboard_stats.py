"""Admin overview numbers: live counts, honest failures, no usernames or addresses on the page."""

from __future__ import annotations

from datetime import date, datetime, timezone
from unittest.mock import AsyncMock, PropertyMock, patch

import pytest
from httpx import ASGITransport, AsyncClient

from app import supabase_ops
from app.config import settings
from app.main import create_app
from app.services import dashboard_stats as stats
from scripts import send_year_wraps

NOW = datetime(2026, 12, 23, 22, 30, tzinfo=timezone.utc)  # already Dec 24 in Istanbul

SIGNUPS = [
    {"username": "ada", "status": "waiting", "locale": "tr", "source": "google", "country": "TW", "heard_from": "google", "created_at": "2026-12-23T21:30:00+00:00"},
    {"username": "bob", "status": "waiting", "locale": "en", "source": "google", "country": "ES", "heard_from": None, "created_at": "2026-12-23T10:00:00+00:00"},
    {"username": "cem", "status": "failed", "locale": "en", "source": "direct", "country": "TR", "heard_from": "friend", "created_at": "2026-12-20T10:00:00+00:00"},
    {"username": "dee", "status": "removed", "locale": "en", "source": "x", "country": "US", "heard_from": "x", "created_at": "2026-12-20T10:00:00+00:00"},
    {"username": "eve", "status": "sent", "locale": "es", "source": "direct", "country": "TR", "heard_from": "x", "created_at": "2026-12-19T10:00:00+00:00"},
]
WRAPS = [
    {"username": "Ada", "status": "needs_rescrape", "entry_count": 40},  # kept diary: still a wrap
    {"username": "bob", "status": "private", "entry_count": 0},
]


@pytest.fixture
def supabase_on():
    with patch.object(type(settings), "supabase_enabled", new_callable=PropertyMock, return_value=True):
        yield


async def _page(monkeypatch, tables):
    async def select_strict(table, params):
        assert "email" not in params["select"]
        if table == "year_requests" and "country" in params["select"] and tables.get("old_columns"):
            return None
        rows = tables.get(table)
        return None if rows is None else rows[int(params["offset"]): int(params["offset"]) + int(params["limit"])]

    monkeypatch.setenv("ADMIN_SECRET", "s")
    monkeypatch.setattr(supabase_ops, "select_strict", select_strict)
    monkeypatch.setattr("app.admin._load_operational_incidents", AsyncMock(return_value=[]))
    async with AsyncClient(transport=ASGITransport(app=create_app()), base_url="https://test") as client:
        response = await client.get("/admin/dashboard", headers={"Authorization": "Bearer s"})
    assert response.status_code == 200
    return response.text


def test_signups_are_counted_in_istanbul_days_without_people_who_left():
    s = stats.summarize_signups(SIGNUPS, True, NOW)
    assert (s["total"], s["removed"], s["sent"], s["failed"]) == (4, 1, 1, 1)
    assert (s["today"], s["yesterday"], s["week"]) == (1, 1, 4)
    assert [(p["day"].day, p["count"]) for p in s["series"]] == [(19, 1), (20, 1), (21, 0), (22, 0), (23, 1), (24, 1)]
    assert dict(s["breakdowns"])["Language"][0]["label"] == "English"


def test_readiness_matches_what_the_sender_does():
    r = stats.readiness(SIGNUPS, WRAPS)
    assert {p["key"]: p["count"] for p in r["parts"]} == {"ready": 1, "why": 1, "missing": 1}
    assert stats.NO_WRAP == set(send_year_wraps.NOWRAP_STATUS)
    assert stats.readiness(SIGNUPS, None) is None


def test_ranking_folds_the_tail_and_keeps_not_set_last():
    rows = [{"source": f"s{i}"} for i in range(12)] + [{"source": "big"}] * 5 + [{"source": None}] * 9
    ranked = stats._ranked(rows, "source")
    assert ranked[0]["label"] == "big" and ranked[-1] == {**ranked[-1], "label": "not set", "count": 9}
    assert sum(item["count"] for item in ranked) == len(rows)


@pytest.mark.parametrize("value,ceiling", [(0, 2), (1, 2), (3, 4), (7, 10), (188, 200), (201, 400)])
def test_chart_axis_ends_on_a_round_number(value, ceiling):
    assert stats.nice_ceiling(value) == ceiling
    assert stats.chart([]) is None
    assert stats.chart([{"day": date(2026, 12, 24), "count": value}])["columns"][0]["today"]


@pytest.mark.asyncio
async def test_page_shows_live_counts_and_no_personal_data(monkeypatch, supabase_on):
    many = [{**SIGNUPS[0], "username": f"user{i}"} for i in range(1204)]  # more than one page
    html = await _page(monkeypatch, {"year_requests": many, "year_wrapped": WRAPS, "ops_runs": [
        {"created_at": "2026-12-23T10:00:00Z", "ok": True, "total_films": 300}]})
    for text in ("1,204", "Past the 1,000 goal", "How they heard", "Turkish", "TW", "Ready for the Dec 31 email"):
        assert text in html
    assert "user7" not in html


@pytest.mark.asyncio
async def test_a_failed_read_says_so_instead_of_showing_zero(monkeypatch, supabase_on):
    html = await _page(monkeypatch, {})
    assert "Couldn’t load signups" in html and "Couldn’t load the runs" in html
    assert "to go to the" not in html
    only_wraps_down = await _page(monkeypatch, {"year_requests": SIGNUPS, "ops_runs": []})
    assert "Couldn’t load the stored wraps" in only_wraps_down and "Couldn’t load signups" not in only_wraps_down


@pytest.mark.asyncio
async def test_source_still_shows_before_the_attribution_columns_exist(monkeypatch, supabase_on):
    html = await _page(monkeypatch, {"year_requests": SIGNUPS, "year_wrapped": [], "ops_runs": [], "old_columns": True})
    assert "new database columns" in html and "Google" in html


@pytest.mark.asyncio
async def test_labels_from_visitors_are_escaped(monkeypatch, supabase_on):
    row = {**SIGNUPS[0], "source": "<script>alert(1)</script>"}
    html = await _page(monkeypatch, {"year_requests": [row], "year_wrapped": [], "ops_runs": []})
    assert "<script>alert(1)" not in html
