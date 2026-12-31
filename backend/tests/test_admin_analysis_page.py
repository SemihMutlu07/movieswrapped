"""Admin analysis page and wraps API: live 2026 wrap rows, honest failures, escaped text."""

from __future__ import annotations

from unittest.mock import AsyncMock

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import create_app

WRAPS_RESPONSE = {
    "ok": True,
    "updated": "31 Dec, 03:12",
    "wraps": [
        {
            "username": "ada",
            "status": "ok",
            "status_key": "ok",
            "status_label": "Ready",
            "source": "letterboxd",
            "films": 120,
            "rating": 3.8,
            "generated_at": "2026-12-30T10:00:00+00:00",
            "error": None,
        },
        {
            "username": "bob",
            "status": "needs_rescrape",
            "status_key": "warn",
            "status_label": "Needs rescrape",
            "source": "letterboxd",
            "films": 40,
            "rating": None,
            "generated_at": "2026-12-29T10:00:00+00:00",
            "error": None,
        },
        {
            "username": "cem",
            "status": "empty",
            "status_key": "muted",
            "status_label": "Empty year",
            "source": "letterboxd",
            "films": 0,
            "rating": None,
            "generated_at": "2026-12-28T10:00:00+00:00",
            "error": None,
        },
        {
            "username": "dee",
            "status": "private",
            "status_key": "muted",
            "status_label": "Private",
            "source": "letterboxd",
            "films": 0,
            "rating": None,
            "generated_at": "2026-12-28T10:00:00+00:00",
            "error": None,
        },
        {
            "username": "eve",
            "status": "failed",
            "status_key": "bad",
            "status_label": "Failed",
            "source": "letterboxd",
            "films": 0,
            "rating": None,
            "generated_at": None,
            "error": "<img src=x onerror=alert(1)> scrape failed",
        },
        {
            "username": "<script>alert(1)</script>",
            "status": "failed",
            "status_key": "bad",
            "status_label": "Failed",
            "source": "direct",
            "films": 0,
            "rating": None,
            "generated_at": None,
            "error": None,
        },
    ],
    "summary": {
        "total": 6,
        "ok": 1,
        "needs_rescrape": 1,
        "empty": 1,
        "private": 1,
        "failed": 2,
        "other": 0,
        "avg_films": 26.7,
    },
}

FAILED_RESPONSE = {
    "ok": False,
    "updated": "31 Dec, 03:12",
    "wraps": [],
    "summary": {
        "total": 0,
        "ok": 0,
        "needs_rescrape": 0,
        "empty": 0,
        "private": 0,
        "failed": 0,
        "other": 0,
        "avg_films": None,
    },
}


@pytest.fixture
async def client(monkeypatch):
    monkeypatch.setenv("ADMIN_SECRET", "test-admin-secret")
    async with AsyncClient(transport=ASGITransport(app=create_app()), base_url="https://test") as value:
        yield value


def _mock_wraps(monkeypatch, payload):
    mocked = AsyncMock(return_value=payload)
    monkeypatch.setattr("app.admin.admin_wraps.load_admin_wraps", mocked)
    return mocked


@pytest.mark.asyncio
async def test_analysis_page_requires_auth_and_shows_no_wrap_data(client, monkeypatch):
    mocked = _mock_wraps(monkeypatch, WRAPS_RESPONSE)

    response = await client.get("/admin/analysis")

    assert response.status_code == 200
    assert "ada" not in response.text
    assert "2026 wraps" not in response.text
    mocked.assert_not_awaited()


@pytest.mark.asyncio
async def test_wraps_api_rejects_unauthenticated_requests(client, monkeypatch):
    mocked = _mock_wraps(monkeypatch, WRAPS_RESPONSE)

    response = await client.get("/admin/api/wraps")

    assert response.status_code in (401, 403)
    mocked.assert_not_awaited()


@pytest.mark.asyncio
async def test_analysis_page_renders_live_wrap_rows_and_summary(client, monkeypatch):
    mocked = _mock_wraps(monkeypatch, WRAPS_RESPONSE)

    response = await client.get(
        "/admin/analysis",
        headers={"Authorization": "Bearer test-admin-secret"},
    )

    assert response.status_code == 200
    mocked.assert_awaited_once_with()
    body = response.text
    assert "2026 wraps" in body
    assert "31 Dec, 03:12" in body
    assert "Total wraps" in body
    assert "Avg films" in body
    assert "26.7" in body
    for label in ("Ready", "Needs rescrape", "Empty year", "Private", "Failed"):
        assert label in body
    for username in ("ada", "bob", "cem", "dee", "eve"):
        assert username in body
    assert "<script>alert(1)</script>" not in body
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in body
    assert "<img src=x onerror=alert(1)>" not in body
    assert "&lt;img src=x onerror=alert(1)&gt;" in body


@pytest.mark.asyncio
async def test_analysis_page_shows_could_not_load_without_fake_zero_data(client, monkeypatch):
    _mock_wraps(monkeypatch, FAILED_RESPONSE)

    response = await client.get(
        "/admin/analysis",
        headers={"Authorization": "Bearer test-admin-secret"},
    )

    assert response.status_code == 200
    body = response.text
    assert "Couldn't load the wraps" in body
    tbody = body.split("<tbody", 1)[1].split("</tbody>", 1)[0] if "<tbody" in body else ""
    assert "Ready" not in tbody
    assert "ada" not in tbody


@pytest.mark.asyncio
async def test_wraps_api_returns_contract_json_with_auth(client, monkeypatch):
    mocked = _mock_wraps(monkeypatch, WRAPS_RESPONSE)

    response = await client.get(
        "/admin/api/wraps",
        headers={"Authorization": "Bearer test-admin-secret"},
    )

    assert response.status_code == 200
    mocked.assert_awaited_once_with()
    payload = response.json()
    assert set(payload) == {"ok", "updated", "wraps", "summary"}
    assert payload["ok"] is True
    assert payload["updated"] == "31 Dec, 03:12"
    assert payload["summary"]["total"] == 6
    assert payload["wraps"][0]["username"] == "ada"
