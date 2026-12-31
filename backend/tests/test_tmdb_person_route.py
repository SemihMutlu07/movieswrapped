from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routes import tmdb as tmdb_route


@pytest.fixture(autouse=True)
def clear_person_cache():
    tmdb_route._PERSON_CACHE.clear()
    yield
    tmdb_route._PERSON_CACHE.clear()


def _make_client() -> TestClient:
    app = FastAPI()
    app.state.aiohttp_session = SimpleNamespace()
    app.include_router(tmdb_route.router)
    return TestClient(app)


def test_person_search_prefers_candidate_with_photo_and_caches(monkeypatch):
    mock_search = AsyncMock(
        return_value={
            "results": [
                {"id": 1, "name": "Chloé Zhao", "known_for_department": "Directing", "profile_path": None},
                {"id": 2, "name": "Chloé Zhao", "known_for_department": "Directing", "profile_path": "/zhao.jpg"},
            ]
        }
    )
    monkeypatch.setattr(tmdb_route, "search_person_with_fallback", mock_search)
    monkeypatch.setattr(tmdb_route, "enforce_rate_limit", lambda *a, **k: None)

    client = _make_client()
    first = client.get("/api/tmdb/person/search", params={"name": "Chloé Zhao", "role": "director"})
    assert first.status_code == 200
    body = first.json()
    assert body["found"] is True
    assert body["url"] == "https://image.tmdb.org/t/p/w300/zhao.jpg"
    assert "max-age=86400" in first.headers.get("cache-control", "")

    # Second call hits cache without another TMDB request.
    second = client.get("/api/tmdb/person/search", params={"name": "chloé zhao", "role": "director"})
    assert second.status_code == 200
    assert second.json()["url"] == "https://image.tmdb.org/t/p/w300/zhao.jpg"
    assert mock_search.await_count == 1
