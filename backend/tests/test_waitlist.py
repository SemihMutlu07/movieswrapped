"""POST /api/waitlist and the two Supabase helpers it uses."""

from __future__ import annotations

from unittest.mock import AsyncMock, patch

import pytest
from httpx import ASGITransport, AsyncClient

from app import supabase_ops
from app.config import settings
from app.services.diary_year import DiaryYearError

GOOD = {"username": "@SomeOne", "email": " Fan@Example.com ", "consent": True, "source": "x", "locale": "tr"}
TEASER = {"ok": True, "username": "someone", "year": 2026, "film_count": 47, "capped": False, "source": "rss"}


@pytest.fixture
def supabase_on(monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://example.supabase.co")
    monkeypatch.setattr(settings, "supabase_anon_key", "anon")


@pytest.fixture
async def client():
    with patch.dict("os.environ", {"TMDB_API_KEY": "test-key"}):
        from app.main import create_app

        transport = ASGITransport(app=create_app())
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac


def _patches(*, teaser=TEASER, inserted=True, total=12):
    teaser_mock = patch("app.routes.waitlist.get_year_teaser", side_effect=teaser) if isinstance(teaser, Exception) \
        else patch("app.routes.waitlist.get_year_teaser", return_value=teaser)
    return (
        teaser_mock,
        patch.object(supabase_ops, "insert_new", AsyncMock(return_value=inserted)),
        patch.object(supabase_ops, "count", AsyncMock(return_value=total)),
    )


@pytest.mark.asyncio
async def test_join_saves_a_clean_row_and_hides_small_positions(client, supabase_on):
    t, ins, cnt = _patches(total=12)
    with t, ins as insert_mock, cnt:
        resp = await client.post("/api/waitlist", json=GOOD)
    assert resp.status_code == 200
    body = resp.json()
    assert body["on_list"] is True and body["already_joined"] is False
    assert body["position"] is None
    assert body["film_count"] == 47
    table, row = insert_mock.await_args.args
    assert table == "year_requests"
    assert insert_mock.await_args.kwargs == {"on_conflict": "username,email"}
    assert row["username"] == "someone"
    assert row["email"] == "fan@example.com"
    assert row["source"] == "x" and row["locale"] == "tr"
    assert row["teaser_count"] == 47 and row["teaser_capped"] is False
    assert row["consent_at"]


@pytest.mark.asyncio
async def test_position_shows_from_one_hundred(client, supabase_on):
    t, ins, cnt = _patches(total=143)
    with t, ins, cnt:
        resp = await client.post("/api/waitlist", json=GOOD)
    assert resp.json()["position"] == 143


@pytest.mark.asyncio
async def test_joining_twice_shows_the_first_ticket_number(client, supabase_on):
    t, ins, cnt = _patches(inserted=False, total=143)
    select = patch.object(supabase_ops, "select", AsyncMock(return_value=[{"id": 150}]))
    with t, ins, cnt as count_mock, select as select_mock:
        resp = await client.post("/api/waitlist", json=GOOD)
    assert resp.status_code == 200
    assert resp.json()["already_joined"] is True
    assert resp.json()["position"] == 143
    params = select_mock.await_args.args[1]
    assert params["username"] == "eq.someone" and params["email"] == "eq.fan@example.com"
    count_mock.assert_awaited_once_with("year_requests", {"id": "lte.150"})


@pytest.mark.asyncio
async def test_joining_twice_still_works_when_the_number_cannot_be_read(client, supabase_on):
    t, ins, cnt = _patches(inserted=False)
    with t, ins, cnt as count_mock, patch.object(supabase_ops, "select", AsyncMock(return_value=[])):
        resp = await client.post("/api/waitlist", json=GOOD)
    assert resp.status_code == 200
    assert resp.json()["already_joined"] is True
    assert resp.json()["position"] is None
    count_mock.assert_not_awaited()


@pytest.mark.asyncio
@pytest.mark.parametrize("change,code", [
    ({"consent": False}, "consent_required"),
    ({"email": "not-an-email"}, "invalid_email"),
    ({"email": "a@b"}, "invalid_email"),
    ({"username": "bad name!"}, "invalid_username"),
])
async def test_bad_input_is_rejected_before_anything_is_saved(client, supabase_on, change, code):
    t, ins, cnt = _patches()
    with t as teaser_mock, ins as insert_mock, cnt:
        resp = await client.post("/api/waitlist", json={**GOOD, **change})
    assert resp.status_code == 400
    assert resp.json()["detail"]["error_code"] == code
    teaser_mock.assert_not_called()
    insert_mock.assert_not_awaited()


@pytest.mark.asyncio
async def test_unknown_letterboxd_profile_is_404(client, supabase_on):
    t, ins, cnt = _patches(teaser=DiaryYearError("user_not_found", "nope"))
    with t, ins as insert_mock, cnt:
        resp = await client.post("/api/waitlist", json=GOOD)
    assert resp.status_code == 404
    assert resp.json()["detail"]["error_code"] == "user_not_found"
    insert_mock.assert_not_awaited()


@pytest.mark.asyncio
async def test_blocked_feed_still_lets_a_person_join(client, supabase_on):
    t, ins, cnt = _patches(teaser=DiaryYearError("teaser_unavailable", "blocked"))
    with t, ins as insert_mock, cnt:
        resp = await client.post("/api/waitlist", json=GOOD)
    assert resp.status_code == 200
    assert resp.json()["film_count"] is None
    assert insert_mock.await_args.args[1]["teaser_count"] is None


@pytest.mark.asyncio
async def test_google_referrer_is_stored_without_the_query(client, supabase_on):
    t, ins, cnt = _patches()
    with t, ins as insert_mock, cnt:
        resp = await client.post("/api/waitlist", json={
            **GOOD,
            "source": None,
            "referrer": "https://www.google.com/search?q=secret",
            "landing_path": "/join",
            "browser_language": "zh-TW",
            "heard_from": "other",
            "heard_from_detail": "  a podcast  ",
        })
    assert resp.status_code == 200
    assert resp.json()["source"] == "google"
    row = insert_mock.await_args.args[1]
    assert row["source"] == "google"
    assert row["referrer"] == "google.com"
    assert row["landing_path"] == "/join"
    assert row["browser_language"] == "zh-TW"
    assert row["heard_from"] == "other"
    assert row["heard_from_detail"] == "a podcast"
    assert "secret" not in str(row)


@pytest.mark.asyncio
async def test_campaign_token_still_wins_over_a_google_referrer(client, supabase_on):
    t, ins, cnt = _patches()
    with t, ins as insert_mock, cnt:
        await client.post("/api/waitlist", json={**GOOD, "referrer": "https://www.google.com/"})
    row = insert_mock.await_args.args[1]
    assert row["source"] == "x"
    assert row["referrer"] == "google.com"


@pytest.mark.asyncio
async def test_country_uses_the_body_then_a_geo_header(client, supabase_on):
    t, ins, cnt = _patches()
    with t, ins as insert_mock, cnt:
        await client.post("/api/waitlist", json={**GOOD, "country": "es"}, headers={"cf-ipcountry": "TW"})
    assert insert_mock.await_args.args[1]["country"] == "ES"

    t, ins, cnt = _patches()
    with t, ins as insert_mock, cnt:
        await client.post("/api/waitlist", json=GOOD, headers={"cf-ipcountry": "tw"})
    assert insert_mock.await_args.args[1]["country"] == "TW"

    t, ins, cnt = _patches()
    with t, ins as insert_mock, cnt:
        await client.post("/api/waitlist", json=GOOD, headers={"cf-ipcountry": "XX"})
    assert "country" not in insert_mock.await_args.args[1]


@pytest.mark.asyncio
async def test_a_bad_heard_from_answer_does_not_block_the_signup(client, supabase_on):
    t, ins, cnt = _patches()
    with t, ins as insert_mock, cnt:
        resp = await client.post("/api/waitlist", json={
            **GOOD, "heard_from": "email me", "heard_from_detail": "ada@example.com",
        })
    assert resp.status_code == 200
    row = insert_mock.await_args.args[1]
    assert "heard_from" not in row
    assert "ada@example.com" not in str(row)


@pytest.mark.asyncio
async def test_signup_still_saves_when_attribution_columns_are_missing(client, supabase_on):
    calls = []

    async def insert_new(_table, row, on_conflict=""):
        calls.append(dict(row))
        if "referrer" in row:
            return None
        return True

    t, _ins, cnt = _patches()
    with t, cnt, patch.object(supabase_ops, "insert_new", insert_new):
        resp = await client.post(
            "/api/waitlist",
            json={**GOOD, "referrer": "https://www.google.com/search?q=secret"},
        )
    assert resp.status_code == 200
    assert resp.json()["source"] == "x"
    assert calls[0]["referrer"] == "google.com"
    assert "referrer" not in calls[1]
    assert calls[1]["username"] == "someone"
    assert calls[1]["source"] == "x"
    assert "secret" not in str(calls)


@pytest.mark.asyncio
async def test_unknown_source_and_locale_fall_back(client, supabase_on):
    t, ins, cnt = _patches()
    with t, ins as insert_mock, cnt:
        await client.post("/api/waitlist", json={**GOOD, "source": "<script>", "locale": "de"})
    row = insert_mock.await_args.args[1]
    assert row["source"] == "direct" and row["locale"] == "en"


@pytest.mark.asyncio
async def test_without_supabase_the_waitlist_says_unavailable(client):
    t, ins, cnt = _patches()
    with t as teaser_mock, ins, cnt:
        resp = await client.post("/api/waitlist", json=GOOD)
    assert resp.status_code == 503
    assert resp.json()["detail"]["error_code"] == "waitlist_unavailable"
    teaser_mock.assert_not_called()


@pytest.mark.asyncio
async def test_failed_save_is_503_not_a_false_yes(client, supabase_on):
    t, ins, cnt = _patches(inserted=None)
    with t, ins, cnt:
        resp = await client.post("/api/waitlist", json=GOOD)
    assert resp.status_code == 503


@pytest.mark.asyncio
async def test_join_is_rate_limited(client, supabase_on):
    t, ins, cnt = _patches()
    with t, ins, cnt:
        codes = [(await client.post("/api/waitlist", json=GOOD)).status_code for _ in range(6)]
    assert codes == [200] * 5 + [429]


class _FakeResponse:
    def __init__(self, body, headers=None):
        self._body = body
        self.headers = headers or {}

    def raise_for_status(self):
        return None

    def json(self):
        return self._body


class _FakeClient:
    def __init__(self, response):
        self.response = response
        self.calls = []

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_):
        return None

    async def post(self, url, **kwargs):
        self.calls.append(("post", url, kwargs))
        return self.response

    async def get(self, url, **kwargs):
        self.calls.append(("get", url, kwargs))
        return self.response


@pytest.mark.asyncio
@pytest.mark.parametrize("body,expected", [([{"id": 1}], True), ([], False)])
async def test_insert_new_keeps_existing_rows(supabase_on, body, expected):
    fake = _FakeClient(_FakeResponse(body))
    with patch.object(supabase_ops, "_client", AsyncMock(return_value=fake)):
        result = await supabase_ops.insert_new("year_requests", {"username": "a"}, on_conflict="username,email")
    assert result is expected
    _, url, kwargs = fake.calls[0]
    assert url.endswith("/rest/v1/year_requests")
    assert "ignore-duplicates" in kwargs["headers"]["Prefer"]
    assert kwargs["params"] == {"on_conflict": "username,email"}


@pytest.mark.asyncio
async def test_count_reads_the_content_range_total(supabase_on):
    fake = _FakeClient(_FakeResponse([{"id": 1}], {"content-range": "0-0/143"}))
    with patch.object(supabase_ops, "_client", AsyncMock(return_value=fake)):
        assert await supabase_ops.count("year_requests") == 143
        assert await supabase_ops.count("year_requests", {"id": "lte.150"}) == 143
    assert fake.calls[0][2]["params"] == {"select": "id"}
    assert fake.calls[1][2]["params"] == {"select": "id", "id": "lte.150"}


@pytest.mark.asyncio
async def test_helpers_return_none_when_supabase_is_off():
    assert await supabase_ops.insert_new("year_requests", {}, on_conflict="username,email") is None
    assert await supabase_ops.count("year_requests") is None


@pytest.mark.asyncio
async def test_health_reports_a_signup_that_could_not_be_saved(monkeypatch):
    from httpx import ASGITransport, AsyncClient

    from app.main import create_app
    from app.routes import waitlist

    waitlist._failed_saves.clear()
    monkeypatch.setattr(supabase_ops, "count", AsyncMock(return_value=900))
    insert = AsyncMock()
    monkeypatch.setattr(supabase_ops, "insert", insert)
    async with AsyncClient(transport=ASGITransport(app=create_app()), base_url="https://test") as client:
        assert (await client.get("/health/waitlist")).status_code == 200
        waitlist._note_failed_save()
        bad = await client.get("/health/waitlist")
        assert bad.status_code == 503 and bad.json() == {"ok": False, "database": True, "failed_signups_30m": 1}
        waitlist._failed_saves.clear()
        monkeypatch.setattr(supabase_ops, "count", AsyncMock(return_value=None))
        assert (await client.get("/health/waitlist")).json()["database"] is False
