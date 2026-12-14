"""Unsubscribe / delete-me links: GET confirms, POST removes and scrubs the email."""

from __future__ import annotations

from unittest.mock import AsyncMock, patch

import pytest
from httpx import ASGITransport, AsyncClient

from app import supabase_ops
from app.config import settings
from app.services import mailer


@pytest.fixture
async def client(monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://example.supabase.co")
    monkeypatch.setattr(settings, "supabase_anon_key", "anon")
    monkeypatch.setattr(settings, "supabase_ops_email", "ops@x")
    monkeypatch.setattr(settings, "supabase_ops_password", "pw")
    monkeypatch.setattr(settings, "unsubscribe_secret", "test-secret")
    with patch.dict("os.environ", {"TMDB_API_KEY": "test-key"}):
        from app.main import create_app

        transport = ASGITransport(app=create_app())
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac


def _token(email="fan@example.com"):
    return mailer.leave_token("someone", email)


@pytest.mark.asyncio
async def test_get_only_asks_and_never_removes(client):
    update = AsyncMock(return_value=True)
    with patch.object(supabase_ops, "update", update):
        resp = await client.get(f"/api/waitlist/leave?u=someone&t={_token()}&lang=tr")
    assert resp.status_code == 200
    assert "Abonelikten çık" in resp.text and 'method="post"' in resp.text
    assert resp.headers["cache-control"] == "no-store"
    update.assert_not_awaited()


@pytest.mark.asyncio
async def test_post_removes_matching_row_and_scrubs_email(client):
    rows = [{"id": 7, "email": "other@example.com"}, {"id": 9, "email": "fan@example.com"}]
    update = AsyncMock(return_value=True)
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=rows)), \
            patch.object(supabase_ops, "update", update):
        # Same shape as a mail client's RFC 8058 one-click POST.
        resp = await client.post(
            f"/api/waitlist/leave?u=someone&t={_token()}",
            content="List-Unsubscribe=One-Click",
            headers={"content-type": "application/x-www-form-urlencoded"},
        )
    assert resp.status_code == 200 and "off the list" in resp.text
    update.assert_awaited_once_with(
        "year_requests", {"id": "eq.9"}, {"status": "removed", "email": "removed-9"}
    )


@pytest.mark.asyncio
async def test_wrong_token_changes_nothing_but_answers_the_same(client):
    update = AsyncMock(return_value=True)
    rows = [{"id": 9, "email": "fan@example.com"}]
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=rows)), \
            patch.object(supabase_ops, "update", update):
        resp = await client.post(f"/api/waitlist/leave?u=someone&t={_token('x@y.co')}")
    assert resp.status_code == 200 and "off the list" in resp.text
    update.assert_not_awaited()


@pytest.mark.asyncio
async def test_lookup_failure_is_an_error_not_a_fake_success(client):
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=None)):
        resp = await client.post(f"/api/waitlist/leave?u=someone&t={_token()}")
    assert resp.status_code == 503


@pytest.mark.asyncio
@pytest.mark.parametrize("query", ["u=someone&t=short", "u=Bad%20Name&t=" + "a" * 32, ""])
async def test_malformed_links_get_the_broken_link_page(client, query):
    assert (await client.get(f"/api/waitlist/leave?{query}")).status_code == 400
    assert (await client.post(f"/api/waitlist/leave?{query}")).status_code == 400
