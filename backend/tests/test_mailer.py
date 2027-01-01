"""Waitlist confirmation email: content, Resend call, and wiring into POST /api/waitlist."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import AsyncMock, patch

import httpx
import pytest
from httpx import ASGITransport, AsyncClient

from app import supabase_ops
from app.config import settings
from app.services import mailer

GOOD = {"username": "someone", "email": "fan@example.com", "consent": True, "locale": "tr"}
TEASER = {"ok": True, "username": "someone", "year": 2026, "film_count": 47, "capped": False, "source": "rss"}


@pytest.fixture
def mail_on(monkeypatch):
    monkeypatch.setattr(settings, "resend_api_key", "re_test")
    monkeypatch.setattr(settings, "mail_from", "MoviesWrapped <wrap@mail.movieswrapped.com>")
    monkeypatch.setattr(settings, "mail_reply_to", "")


def _fake_client(status=200, text='{"id":"x"}', exc=None):
    calls = []

    class FakeClient:
        def __init__(self, *a, **kw):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return False

        async def post(self, url, json=None, headers=None):
            calls.append({"url": url, "json": json, "headers": headers})
            if exc:
                raise exc
            return httpx.Response(status, text=text)

    return FakeClient, calls


def test_confirmation_copy_is_localized_and_escaped():
    tr = mailer.build_confirmation("someone", "tr", 47)
    assert tr["subject"] == "2026 wrap listesine girdin"
    assert "47 film" in tr["text"]
    assert "/privacy?lang=tr" in tr["html"]
    en = mailer.build_confirmation("someone", "xx", None)
    assert en["subject"].startswith("You're on the list")
    assert "films" not in en["text"].split("\n\n")[2]  # no teaser line without a count
    assert "/privacy?lang=en" in en["html"]
    weird = mailer.build_confirmation("<b>", "en", None)
    assert "@&lt;b&gt;" in weird["html"] and "@<b>" not in weird["html"]


@pytest.mark.asyncio
async def test_skipped_without_config(monkeypatch):
    monkeypatch.setattr(settings, "resend_api_key", "")
    FakeClient, calls = _fake_client()
    with patch.object(mailer.httpx, "AsyncClient", FakeClient):
        assert await mailer.send_waitlist_confirmation("a@b.co", "someone", "en", 3) is False
    assert calls == []


@pytest.mark.asyncio
async def test_sends_to_resend_with_idempotency_key(mail_on):
    FakeClient, calls = _fake_client()
    with patch.object(mailer.httpx, "AsyncClient", FakeClient):
        assert await mailer.send_waitlist_confirmation("fan@example.com", "someone", "en", 47) is True
    (call,) = calls
    assert call["url"] == "https://api.resend.com/emails"
    assert call["json"]["to"] == ["fan@example.com"]
    assert call["json"]["from"] == "MoviesWrapped <wrap@mail.movieswrapped.com>"
    assert call["headers"]["Authorization"] == "Bearer re_test"
    assert call["headers"]["Idempotency-Key"] == "waitlist-someone-fan@example.com"
    assert "reply_to" not in call["json"]


def _sequence_client(responses):
    calls = []

    class FakeClient:
        def __init__(self, *a, **kw):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return False

        async def post(self, url, json=None, headers=None):
            calls.append(headers["Idempotency-Key"])
            return responses[len(calls) - 1]

    return FakeClient, calls


@pytest.mark.asyncio
async def test_rate_limit_is_retried_with_same_idempotency_key(mail_on, monkeypatch):
    waits = []

    async def fake_sleep(seconds):
        waits.append(seconds)

    monkeypatch.setattr(mailer, "_sleep", fake_sleep)
    FakeClient, calls = _sequence_client([
        httpx.Response(429, headers={"retry-after": "2"}, text="slow down"),
        httpx.Response(200, text='{"id":"x"}'),
    ])
    with patch.object(mailer.httpx, "AsyncClient", FakeClient):
        assert await mailer.send_wrap_email("fan@example.com", "someone", "en", {"stats": {"entry_count": 3}}) is True
    assert waits == [2.0]
    assert calls == ["wrap-2026-someone-fan@example.com"] * 2


@pytest.mark.asyncio
async def test_rate_limit_gives_up_after_three_tries(mail_on, monkeypatch):
    monkeypatch.setattr(mailer, "_sleep", AsyncMock())
    FakeClient, calls = _sequence_client([httpx.Response(429, text="slow down")] * 3)
    with patch.object(mailer.httpx, "AsyncClient", FakeClient):
        assert await mailer.send_waitlist_confirmation("fan@example.com", "someone", "en", 1) is False
    assert len(calls) == mailer.SEND_ATTEMPTS


def _get_client(pages):
    seen = []

    class FakeClient:
        def __init__(self, *a, **kw):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return False

        async def get(self, url, params=None, headers=None):
            seen.append(dict(params or {}))
            return pages[len(seen) - 1]

    return FakeClient, seen


@pytest.mark.asyncio
async def test_suppression_list_is_paged_and_lowercased(mail_on):
    FakeClient, seen = _get_client([
        httpx.Response(200, json={"object": "list", "has_more": True, "data": [{"id": "s1", "email": "A@X.com"}]}),
        httpx.Response(200, json={"object": "list", "has_more": False, "data": [{"id": "s2", "email": "b@y.com"}]}),
    ])
    with patch.object(mailer.httpx, "AsyncClient", FakeClient):
        assert await mailer.suppressed_addresses() == {"a@x.com", "b@y.com"}
    assert seen[0] == {"limit": "100"} and seen[1] == {"limit": "100", "after": "s1"}


@pytest.mark.asyncio
async def test_suppression_list_unavailable_returns_none(mail_on):
    FakeClient, _ = _get_client([httpx.Response(403, text="not in beta")])
    with patch.object(mailer.httpx, "AsyncClient", FakeClient):
        assert await mailer.suppressed_addresses() is None


@pytest.mark.asyncio
async def test_rejection_and_network_errors_return_false(mail_on):
    FakeClient, _ = _fake_client(status=403, text='{"message":"domain is not verified"}')
    with patch.object(mailer.httpx, "AsyncClient", FakeClient):
        assert await mailer.send_waitlist_confirmation("fan@example.com", "someone", "en", 1) is False
    FakeClient, _ = _fake_client(exc=httpx.ConnectError("down"))
    with patch.object(mailer.httpx, "AsyncClient", FakeClient):
        assert await mailer.send_waitlist_confirmation("fan@example.com", "someone", "en", 1) is False


@pytest.fixture
async def client(monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://example.supabase.co")
    monkeypatch.setattr(settings, "supabase_anon_key", "anon")
    monkeypatch.setattr(settings, "supabase_ops_email", "ops@x")
    monkeypatch.setattr(settings, "supabase_ops_password", "pw")
    with patch.dict("os.environ", {"TMDB_API_KEY": "test-key"}):
        from app.main import create_app

        transport = ASGITransport(app=create_app())
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac


@pytest.mark.asyncio
@pytest.mark.parametrize("inserted, expect_send", [(True, True), (False, False)])
async def test_signup_sends_only_for_new_rows(client, inserted, expect_send):
    send = AsyncMock(return_value=True)
    with patch("app.routes.waitlist.get_year_teaser", return_value=TEASER), \
            patch.object(supabase_ops, "insert_new", AsyncMock(return_value=inserted)), \
            patch.object(supabase_ops, "count", AsyncMock(return_value=143)), \
            patch.object(mailer, "send_waitlist_confirmation", send):
        resp = await client.post("/api/waitlist", json=GOOD)
    assert resp.status_code == 200
    if expect_send:
        send.assert_called_once_with("fan@example.com", "someone", "tr", 47, False, 143)
    else:
        send.assert_not_called()


@pytest.mark.asyncio
async def test_failed_email_does_not_fail_signup(client):
    with patch("app.routes.waitlist.get_year_teaser", return_value=TEASER), \
            patch.object(supabase_ops, "insert_new", AsyncMock(return_value=True)), \
            patch.object(supabase_ops, "count", AsyncMock(return_value=5)), \
            patch.object(mailer, "send_waitlist_confirmation", AsyncMock(side_effect=RuntimeError("boom"))):
        resp = await client.post("/api/waitlist", json=GOOD)
    assert resp.status_code == 200 and resp.json()["on_list"] is True


WRAP = {
    "stats": {
        "entry_count": 120,
        "rewatch_known": False,
        "rewatch_count": None,
        "rated_count": 110,
        "average_rating": 3.46,
        "busiest_month": "2026-05",
        "first_watch": "2026-01-03",
        "last_watch": "2026-12-28",
        "top_rated": [
            {"title": "Autumn Sonata", "rating": 4.5, "film_url": "https://letterboxd.com/film/autumn-sonata/"},
            {"title": "<script>", "rating": 5.0, "film_url": "javascript:alert(1)"},
        ],
    }
}


def test_wrap_email_is_localized_and_escaped():
    tr = mailer.build_wrap("someone", "tr", WRAP)
    assert tr["subject"] == "@someone, 2026 film yılın hazır"
    assert "Mayıs" in tr["html"] and "3,5 ★" in tr["html"]
    assert "https://movieswrapped.com/year?u=someone&amp;lang=tr" in tr["html"]
    assert "MOVIESWRAPPED · 2026" in tr["html"]  # brand never goes through Turkish uppercase
    assert "&lt;script&gt;" in tr["html"] and "<script>" not in tr["html"]
    assert "javascript:" not in tr["html"]  # only letterboxd.com film links are linked
    assert "★★★★½" in tr["text"]
    en = mailer.build_wrap("someone", "xx", WRAP)
    assert "May" in en["html"] and "Jan 3" in en["html"] and "/year?u=someone&lang=en" in en["text"]


def test_wrap_email_without_logs():
    msg = mailer.build_wrap("someone", "en", {"stats": {"entry_count": 0}})
    assert "no 2026 logs" in msg["text"]
    assert "Your top rated" not in msg["html"] and "Average rating" not in msg["html"]


PURPLE = ("#6d28ff", "#d8bcff", "#dcb8ff", "#c026d3", "#dcfb4d", "#0a080d")


def test_emails_use_the_circles_look_in_light_and_dark():
    join = mailer.build_confirmation("someone", "en", 47, position=12)
    wrap = mailer.build_wrap("someone", "en", WRAP)
    empty = mailer.build_wrap("someone", "en", {"stats": {"entry_count": 0}})
    public = Path(__file__).resolve().parents[2] / "frontend" / "public" / "email"
    for name in ("orb-orange.png", "orb-green.png", "orb-blue.png"):
        assert (public / name).is_file()
    for msg in (join, wrap, empty):
        html = msg["html"]
        assert "#f5f5f5" in html and "#ffffff" in html and "#111111" in html and "#0a6b32" in html
        assert "feTurbulence" not in html
        assert 'content="light dark"' in html
        assert "prefers-color-scheme:light" not in html
        assert "prefers-color-scheme:dark" in html
        assert "data-ogsc" in html and "data-ogsb" in html
        # Never freeze card/page fills with linear-gradient: Gmail dark mode leaves gradients white while inverting text.
        assert "linear-gradient(#f5f5f5" not in html
        assert "linear-gradient(#ffffff" not in html
        assert "linear-gradient(#111111" not in html
        assert "https://movieswrapped.com/email/orb-orange.png" in html
        assert "https://movieswrapped.com/email/orb-green.png" in html
        assert "https://movieswrapped.com/email/orb-blue.png" in html
        assert "radial-gradient" not in html
        assert 'alt=""' in html
        for old in PURPLE:
            assert old not in html
        assert msg["text"]
        assert "/privacy?lang=en" in html
        assert "Reply to this email" not in html
        assert "What was the film of your year?" not in html
        assert "What was the film of your year?" not in msg["text"]
    leave = "https://movieswrapped.com/api/waitlist/leave?u=someone&t=abc&lang=en"
    join_leave = mailer.build_confirmation("someone", "en", 3, leave=leave)
    wrap_leave = mailer.build_wrap("someone", "en", WRAP, leave=leave)
    assert leave.replace("&", "&amp;") in join_leave["html"]
    assert "Unsubscribe and delete my email" in join_leave["html"]
    assert "Unsubscribe and delete my email" in wrap_leave["html"]
    assert leave.replace("&", "&amp;") in wrap_leave["html"]
    assert leave in wrap_leave["text"]
    assert "How we handle your data" in wrap_leave["html"]


def test_wrap_email_shows_letterboxd_posters_and_keeps_the_title():
    poster = "https://a.ltrbxd.com/resized/film-poster/1/heat.jpg"
    wrap = {
        **WRAP,
        "stats": {
            **WRAP["stats"],
            "top_rated": [
                {"title": "Heat", "rating": 5.0, "film_url": "https://letterboxd.com/film/heat/", "poster_url": poster},
                {"title": "No Poster", "rating": 4.5, "poster_url": "https://image.tmdb.org/t/p/w342/x.jpg"},
            ],
        },
    }
    html = mailer.build_wrap("someone", "en", wrap)["html"]
    assert f'src="{poster}"' in html
    assert "Heat" in html and "No Poster" in html
    assert "image.tmdb.org" not in html


@pytest.mark.asyncio
async def test_wrap_send_uses_its_own_idempotency_key(mail_on):
    FakeClient, calls = _fake_client()
    with patch.object(mailer.httpx, "AsyncClient", FakeClient):
        assert await mailer.send_wrap_email("fan@example.com", "someone", "tr", WRAP) is True
    (call,) = calls
    assert call["headers"]["Idempotency-Key"] == "wrap-2026-someone-fan@example.com"
    assert call["json"]["tags"] == [{"name": "kind", "value": "year_wrap"}]


# ---------------------------------------------------------------- follow, leave, share image


@pytest.fixture
def leave_on(monkeypatch):
    monkeypatch.setattr(settings, "unsubscribe_secret", "test-secret")


def test_both_emails_have_follow_links_and_fan_note():
    for msg in (mailer.build_confirmation("someone", "en", 3), mailer.build_wrap("someone", "en", WRAP)):
        assert "https://www.instagram.com/berdan4real/" in msg["html"]
        assert "https://letterboxd.com/semihmutsuz/" in msg["html"]
        assert "https://www.instagram.com/semihmutsuz/" in msg["html"]
        assert "not affiliated with Letterboxd" in msg["html"]
        assert "https://www.instagram.com/berdan4real/" in msg["text"]
    tr = mailer.build_wrap("someone", "tr", WRAP)
    assert "Bizi takip et" in tr["html"] and "hayran projesidir" in tr["text"]


def test_leave_link_is_signed_and_never_contains_the_address(leave_on):
    url = mailer.leave_url("Someone", "Fan@Example.com", "tr")
    assert url.startswith("https://movieswrapped.com/api/waitlist/leave?u=Someone&t=")
    assert "example.com" not in url and url.endswith("&lang=tr")
    assert mailer.leave_token("someone", "fan@example.com") == mailer.leave_token("SOMEONE", " fan@example.com ")
    assert mailer.leave_token("someone", "fan@example.com") != mailer.leave_token("someone", "other@example.com")
    msg = mailer.build_wrap("someone", "en", WRAP, leave=url)
    assert "Unsubscribe and delete my email" in msg["html"] and url in msg["text"]


def test_leave_link_omitted_when_nothing_can_sign(monkeypatch):
    monkeypatch.setattr(settings, "unsubscribe_secret", "")
    monkeypatch.setattr(settings, "supabase_ops_password", "")
    assert mailer.leave_url("someone", "fan@example.com", "en") is None
    assert "Unsubscribe" not in mailer.build_wrap("someone", "en", WRAP)["html"]


def test_leave_key_falls_back_to_ops_password(monkeypatch):
    monkeypatch.setattr(settings, "unsubscribe_secret", "")
    monkeypatch.setattr(settings, "supabase_ops_password", "pw")
    assert mailer.leave_token("someone", "fan@example.com")


@pytest.mark.asyncio
async def test_sends_one_click_unsubscribe_headers(mail_on, leave_on):
    FakeClient, calls = _fake_client()
    with patch.object(mailer.httpx, "AsyncClient", FakeClient):
        assert await mailer.send_wrap_email("fan@example.com", "someone", "en", WRAP) is True
        assert await mailer.send_waitlist_confirmation("fan@example.com", "someone", "en", 3) is True
    for call in calls:
        h = call["json"]["headers"]
        assert h["List-Unsubscribe"].startswith("<https://movieswrapped.com/api/waitlist/leave?u=someone&t=")
        assert h["List-Unsubscribe-Post"] == "List-Unsubscribe=One-Click"


def test_share_image_shows_only_when_hosted():
    assert "cdn.example.com" not in mailer.build_wrap("someone", "en", WRAP)["html"]
    bad = mailer.build_wrap("someone", "en", {**WRAP, "share_image_url": "javascript:alert(1)"})
    assert "javascript:alert(1)" not in bad["html"]
    img = "https://cdn.example.com/2026/someone.png"
    msg = mailer.build_wrap("someone", "en", {**WRAP, "share_image_url": img})
    assert f'src="{img}"' in msg["html"] and "Share your card on Instagram or anywhere else. Tag @berdan4real &amp; @semihmutsuz on Instagram." in msg["html"]
    assert img in msg["text"]
    tr = mailer.build_wrap("someone", "tr", {**WRAP, "share_image_url": img})
    assert "@berdan4real ve @semihmutsuz hesaplarını etiketle" in tr["html"]
    empty = mailer.build_wrap("someone", "en", {"stats": {"entry_count": 0}, "share_image_url": img})
    assert img not in empty["html"]  # no card for an empty year
    plain = mailer.build_wrap("someone", "en", WRAP)
    reason = "Your full wrap has the rest of your 120 film-log year."
    share = "Save a card from the wrap, then share it on Instagram or anywhere else. Tag @berdan4real &amp; @semihmutsuz if you post on Instagram."
    assert reason in plain["html"]
    assert share in plain["html"]
    assert reason in plain["text"]
    assert "You logged 120 films" not in plain["html"]
    assert "Post it on Instagram" not in plain["html"]
    assert plain["html"].index(reason) < plain["html"].index("See your full wrap")
    assert plain["html"].index("See your full wrap") < plain["html"].index(share)
    bookend = mailer.build_wrap("someone", "en", {
        **WRAP,
        "year": 2026,
        "entries": [
            {"title": "Heat", "watch_date": "2026-01-03"},
            {"title": "Fargo", "watch_date": "2026-12-02"},
        ],
    })
    story = "Your full wrap has the rest of your year, from your first film, Heat, to your latest, Fargo."
    assert story in bookend["html"] and story in bookend["text"]
    same = mailer.build_wrap("someone", "en", {
        **WRAP,
        "year": 2026,
        "entries": [
            {"title": "Heat", "watch_date": "2026-01-03"},
            {"title": "Heat", "watch_date": "2026-12-02"},
        ],
    })
    assert reason in same["html"] and "from your first film" not in same["html"]
    titled = {
        **WRAP,
        "year": 2026,
        "entries": [
            {"title": "Heat", "watch_date": "2026-01-03"},
            {"title": "Fargo", "watch_date": "2026-12-02"},
        ],
    }
    for lang in LANGS:
        msg = mailer.build_wrap("someone", lang, titled)
        expected = mailer._COPY[lang]["open_why"].format(first="Heat", last="Fargo")
        assert expected in msg["html"] and expected in msg["text"]


def test_wrap_email_shows_months_and_days_from_the_diary():
    days = ["2026-01-03", "2026-03-14", "2026-03-14", "2026-03-14", "2026-05-01", "2025-12-31", "", None]
    wrap = {**WRAP, "year": 2026, "entries": [{"watch_date": d} for d in days]}
    en = mailer.build_wrap("someone", "en", wrap)
    assert "MONTH BY MONTH" in en["html"]
    assert "You watched something on 3 days. Your biggest was Mar 14, with 3 film logs." in en["text"]
    assert "14 Mart: 3 film" in mailer.build_wrap("someone", "tr", wrap)["html"]
    # No diary rows saved: no chart and no day line.
    assert "MONTH BY MONTH" not in mailer.build_wrap("someone", "en", WRAP)["html"]


def test_turkish_headings_keep_their_dotted_i():
    assert mailer._upper("2026 özetin hazır", "tr") == "2026 ÖZETİN HAZIR"
    assert mailer._upper("This is it", "en") == "THIS IS IT"


LANGS = ["en", "tr", "es", "id", "pt-br", "zh-tw"]


def test_every_language_has_all_the_copy():
    from string import Formatter

    fields = lambda text: {name for _, name, _, _ in Formatter().parse(text) if name}  # noqa: E731
    for table in (mailer._COPY, mailer._LEAVE_COPY):
        assert set(table) == set(LANGS)
        for lang in LANGS:
            assert set(table[lang]) == set(table["en"]), lang
            for key, text in table["en"].items():
                assert fields(table[lang][key]) == fields(text), (lang, key)
    assert all(len(mailer._MONTHS[lang]) == 12 for lang in LANGS)


def test_new_languages_build_every_email():
    days = [{"watch_date": d} for d in ["2026-01-03", "2026-03-14", "2026-03-14", "2026-03-14", "2026-05-01"]]
    wrap = {**WRAP, "year": 2026, "entries": days}
    day = {"es": "14 de marzo", "id": "14 Maret", "pt-br": "14 de março", "zh-tw": "3月14日"}
    for lang, text in day.items():
        msg = mailer.build_wrap("someone", lang.upper(), wrap)
        assert text in msg["text"] and "{" not in msg["text"]
        assert "/year?u=someone&lang=en" in msg["text"]  # the wrap page is only en/tr
        join = mailer.build_confirmation("someone", lang, 47)
        assert f"https://movieswrapped.com/{lang}?from=email" in join["text"]
        assert "47" in join["text"] and "/privacy?lang=en" in join["html"]
        built = mailer.build_wrap("someone", lang, wrap)
        reason = mailer._COPY[lang]["open_why_short"].format(count=120)
        assert reason in built["text"] and "{" not in built["text"]
        assert mailer._COPY[lang]["reply_line"]
        for state in ("ask", "done", "bad"):
            assert mailer._LEAVE_COPY[lang]["back"] in mailer.build_leave_page(lang, state, "someone", "/x")
    assert "3,5 ★" in mailer.build_wrap("someone", "es", wrap)["html"]
    assert 'lang="zh-Hant-TW"' in mailer.build_wrap("someone", "zh-TW", wrap)["html"]
    assert "https://movieswrapped.com/tr?from=email" in mailer.build_confirmation("someone", "tr", 1)["text"]


@pytest.mark.parametrize("locale", ["en", "tr", "es", "pt-br", "id", "zh-tw"])
def test_nowrap_email_is_localized_with_the_right_next_step(locale):
    private = mailer.build_nowrap("<b>", locale, "private")
    empty = mailer.build_nowrap("someone", locale, "empty")
    assert "@&lt;b&gt;" in private["html"] and "@<b>" not in private["html"]
    assert "?from=nowrap" in private["text"] and "/upload" not in private["text"]
    assert "/upload?from=nowrap" in empty["text"]
    assert empty["subject"].startswith("@someone")
    assert mailer.build_nowrap("x", locale, "weird")["text"] == mailer.build_nowrap("x", locale, "empty")["text"]


@pytest.mark.asyncio
async def test_nowrap_send_uses_its_own_idempotency_key(mail_on):
    FakeClient, calls = _fake_client()
    with patch.object(mailer.httpx, "AsyncClient", FakeClient):
        assert await mailer.send_nowrap_email("fan@example.com", "someone", "en", "empty") is True
    assert calls[0]["headers"]["Idempotency-Key"] == "nowrap-2026-someone-fan@example.com"
    assert calls[0]["json"]["tags"] == [{"name": "kind", "value": "year_nowrap"}]


@pytest.mark.parametrize("locale", ["en", "tr", "es", "pt-br", "id", "zh-tw"])
def test_confirmation_drops_the_jan_1_promise_after_the_drop(locale):
    before = mailer.build_confirmation("someone", locale, 3, now=mailer.DROP_AT - mailer.timedelta(minutes=1))
    after = mailer.build_confirmation("someone", locale, 3, now=mailer.DROP_AT)
    assert before["text"] != after["text"]
    for date in ("January 1", "Jan 1", "1 Ocak", "1 de enero", "1 ene", "1 de janeiro", "1 jan", "1 Januari", "1 Jan", "1 月 1", "1月1"):
        assert date not in after["text"] and date not in after["html"]
    c = mailer._COPY[mailer._lang(locale)]
    assert c["after_body"].format(username="someone") in after["text"]
    assert c["body"].format(username="someone") in before["text"]


@pytest.mark.parametrize("locale,number", [
    ("en", "No. 143"), ("tr", "No. 143"), ("es", "N.º 143"), ("pt-br", "N.º 143"), ("id", "No. 143"), ("zh-tw", "第 143 位"),
])
def test_confirmation_ticket_shows_the_number(locale, number):
    msg = mailer.build_confirmation("someone", locale, 3, position=143)
    assert number in msg["html"] and number in msg["text"]
    assert "01.01.2027" not in msg["html"]


def test_confirmation_ticket_without_a_number_shows_the_date():
    msg = mailer.build_confirmation("someone", "en", 3, now=mailer.DROP_AT - mailer.timedelta(minutes=1))
    assert "Jan 1, 2027" in msg["html"] and "01.01.2027" not in msg["html"] and "No. " not in msg["html"]


@pytest.mark.asyncio
async def test_quota_error_is_not_retried_and_is_reported(mail_on, monkeypatch):
    monkeypatch.setattr(mailer, "quota_exceeded", None)
    FakeClient, calls = _fake_client(429, '{"name":"daily_quota_exceeded","message":"You have reached your daily email quota."}')
    with patch.object(mailer.httpx, "AsyncClient", FakeClient):
        assert await mailer.send_wrap_email("fan@example.com", "someone", "en", WRAP) is False
    assert len(calls) == 1
    assert mailer.quota_exceeded == "daily_quota_exceeded"

def test_reply_invitation_shows_only_when_reply_to_is_set(monkeypatch):
    invite = "What was the film of your year? Just reply and tell us. We read every reply."
    share = "Save a card from the wrap, then share it on Instagram or anywhere else."
    monkeypatch.setattr(settings, "mail_reply_to", "")
    hidden = mailer.build_wrap("someone", "en", WRAP)
    assert invite not in hidden["html"] and invite not in hidden["text"]
    monkeypatch.setattr(settings, "mail_reply_to", "wrap-replies@example.com")
    shown = mailer.build_wrap("someone", "en", WRAP)
    assert invite in shown["html"] and invite in shown["text"]
    assert "wrap-replies@example.com" not in shown["html"]
    assert shown["html"].index(share) < shown["html"].index(invite)
    assert shown["html"].index(invite) < shown["html"].index("Unsubscribe") if "Unsubscribe" in shown["html"] else True
    assert shown["html"].index(invite) < shown["html"].index("How we handle your data")
    join = mailer.build_confirmation("someone", "en", 3)
    assert invite not in join["html"]
    empty = mailer.build_wrap("someone", "en", {"stats": {"entry_count": 0}})
    assert invite not in empty["html"] and invite not in empty["text"]
    for lang in LANGS:
        msg = mailer.build_wrap("someone", lang, WRAP)
        assert mailer._COPY[lang]["reply_line"] in msg["html"]
        assert mailer._COPY[lang]["reply_line"] in msg["text"]


def test_broken_leave_page_points_to_public_contact_when_reply_to_is_empty(monkeypatch):
    contact = mailer.PUBLIC_CONTACT
    monkeypatch.setattr(settings, "mail_reply_to", "")
    for lang in LANGS:
        page = mailer.build_leave_page(lang, "bad")
        assert contact in page
        assert mailer._e(mailer._LEAVE_COPY[lang]["bad_contact"].format(email=contact)) in page
        assert mailer._e(mailer._LEAVE_COPY[lang]["bad"]) not in page
    monkeypatch.setattr(settings, "mail_reply_to", "wrap-replies@example.com")
    for lang in LANGS:
        page = mailer.build_leave_page(lang, "bad")
        assert mailer._e(mailer._LEAVE_COPY[lang]["bad"]) in page
        assert contact not in page


def test_long_heading_words_shrink_to_fit_a_phone():
    # "HAZIRLAYAMADIK." at 48px was wider than a 390px screen.
    assert mailer._hero_size("Özetini hazırlayamadık.", "tr") <= 33
    assert "font-size:32px;line-height:1;color:#111111" in mailer.build_nowrap("someone", "tr", "private")["html"]
    for lang in ("en", "tr"):
        assert mailer._hero_size(mailer._COPY[lang]["wrap_heading"], lang) == 48
    assert mailer._hero_size(mailer._COPY["zh-tw"]["nowrap_heading"], "zh-tw") <= 32
    assert mailer._hero_size(mailer._COPY["zh-tw"]["heading"], "zh-tw") >= 32
