"""GET /api/year-wrapped under trouble: a failed read must not look like "no wrap yet"."""

from __future__ import annotations

from unittest.mock import AsyncMock, PropertyMock, patch

import pytest
from httpx import ASGITransport, AsyncClient

from app import supabase_ops
from app.config import settings
from app.main import create_app
from app.routes.diary_year import reset_ready_cache
from app.security import reset_rate_limits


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


async def _get(client):
    return await client.get("/api/year-wrapped", params={"username": "ada"})


@pytest.mark.asyncio
async def test_failed_read_is_a_503_and_not_being_prepared(client, monkeypatch):
    monkeypatch.setattr(supabase_ops, "select_strict", AsyncMock(return_value=None))
    response = await _get(client)
    assert response.status_code == 503
    assert response.json()["detail"]["error_code"] == "wrap_unavailable"
    assert response.headers["retry-after"] == "3"


@pytest.mark.asyncio
async def test_no_row_is_still_being_prepared(client, monkeypatch):
    monkeypatch.setattr(supabase_ops, "select_strict", AsyncMock(return_value=[]))
    response = await _get(client)
    assert response.status_code == 200 and response.json()["state"] == "being_prepared"


@pytest.mark.asyncio
async def test_sixty_people_behind_one_address_all_get_an_answer(client, monkeypatch):
    monkeypatch.setattr(supabase_ops, "select_strict", AsyncMock(return_value=[]))
    assert {(await _get(client)).status_code for _ in range(60)} == {200}
