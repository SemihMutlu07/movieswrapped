"""Live scrape / worker product surfaces must not ship."""
from unittest.mock import patch

import pytest
from httpx import ASGITransport, AsyncClient


@pytest.fixture
async def client():
    with patch.dict("os.environ", {"TMDB_API_KEY": "test-key"}):
        from app.main import create_app

        app = create_app()
        app.state.aiohttp_session = object()
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "method,path",
    [
        ("POST", "/api/scrape-profile"),
        ("POST", "/api/import-scrape"),
        ("POST", "/api/worker/heartbeat"),
        ("GET", "/api/worker/next"),
    ],
)
async def test_live_scrape_and_worker_routes_are_gone(client: AsyncClient, method: str, path: str):
    response = await client.request(method, path, json={"username": "alice"} if method == "POST" else None)
    assert response.status_code == 404
