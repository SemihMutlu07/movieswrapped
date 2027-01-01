"""2026 wrap batch sender: dry run by default, skips users without a wrap, marks and scrubs sent rows."""

from __future__ import annotations

from unittest.mock import AsyncMock, patch

import pytest

from app import supabase_ops
from app.services import mailer
from scripts import send_year_wraps as job

ROWS = [
    {"id": 1, "username": "ada", "email": "ada@example.com", "locale": "tr", "status": "waiting"},
    {"id": 2, "username": "nowrap", "email": "n@example.com", "locale": "en", "status": "waiting"},
    {"id": 3, "username": "bob", "email": "bob@example.com", "locale": "en", "status": "failed"},
]
WRAPS = {"ada": {"stats": {"entry_count": 12}}, "bob": {"stats": {"entry_count": 3}}}


def _load(username, year):
    return WRAPS.get(username)


async def _no_sleep(_):
    return None


@pytest.fixture(autouse=True)
def _suppression_list_read_ok():
    """Real sends now stop when the list is unreadable; tests that need that patch it themselves."""
    with patch.object(mailer, "suppressed_addresses", AsyncMock(return_value=set())):
        yield


@pytest.mark.asyncio
async def test_dry_run_sends_and_writes_nothing():
    send, update = AsyncMock(return_value=True), AsyncMock(return_value=True)
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=ROWS)), \
            patch.object(supabase_ops, "update", update), \
            patch.object(mailer, "send_wrap_email", send):
        tally = await job.run(send=False, load_wrap=_load, sleep=_no_sleep)
    assert tally == {"would_send": 2, "no_wrap": 1}
    send.assert_not_called()
    update.assert_not_called()


@pytest.mark.asyncio
async def test_send_marks_sent_scrubs_email_and_marks_failures():
    send = AsyncMock(side_effect=[True, False])  # ada ok, bob rejected
    update = AsyncMock(return_value=True)
    select = AsyncMock(return_value=ROWS)
    with patch.object(supabase_ops, "select_strict", select), \
            patch.object(supabase_ops, "update", update), \
            patch.object(mailer, "send_wrap_email", send):
        tally = await job.run(send=True, load_wrap=_load, sleep=_no_sleep)
    assert tally == {"sent": 1, "failed": 1, "no_wrap": 1}
    assert send.await_args_list[0].args == ("ada@example.com", "ada", "tr", WRAPS["ada"])
    update.assert_any_await("year_requests", {"id": "eq.1"}, {"status": "sent", "email": "deleted-1"})
    update.assert_any_await("year_requests", {"id": "eq.3"}, {"status": "failed"})
    assert all("2" not in call.args[1]["id"] for call in update.await_args_list)  # no-wrap row untouched
    params = select.await_args.args[1]
    assert params["status"] == "in.(waiting,fetched,failed)"  # sent rows are never reloaded


@pytest.mark.asyncio
async def test_only_and_paging():
    page = [{"id": i, "username": "ada", "email": "e", "locale": "en", "status": "waiting"} for i in range(job.PAGE)]
    select = AsyncMock(side_effect=[page, page[:5]])
    with patch.object(supabase_ops, "select_strict", select):
        rows = await job.load_rows("ada")
    assert len(rows) == job.PAGE + 5
    first, second = (c.args[1] for c in select.await_args_list)
    assert first["username"] == "eq.ada" and first["offset"] == "0" and second["offset"] == str(job.PAGE)


def test_main_refuses_without_config(monkeypatch):
    from app.config import settings

    monkeypatch.setattr(settings, "supabase_url", "")
    assert job.main([]) == 2


@pytest.mark.asyncio
async def test_default_loader_reads_supabase_then_falls_back_to_file(monkeypatch):
    stored = {
        "Ada": {"status": "ok", "payload": {"ok": True, "entries": [{"x": 1}], "stats": {"entry_count": 1}}},
        "bob": {"status": "failed", "payload": None},
    }
    monkeypatch.setattr(job.year_store, "load_wrap_map", AsyncMock(return_value=stored))
    monkeypatch.setattr(job, "load_stored_year", lambda name, year: WRAPS.get(name))
    send, update = AsyncMock(return_value=True), AsyncMock(return_value=True)
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=ROWS)), \
            patch.object(supabase_ops, "update", update), \
            patch.object(mailer, "send_wrap_email", send):
        tally = await job.run(send=False, sleep=_no_sleep)
    # ada from Supabase (case-insensitive), bob's failed row falls back to his file, nowrap has neither
    assert tally == {"would_send": 2, "no_wrap": 1}


@pytest.mark.asyncio
async def test_supabase_read_failure_sends_nothing(monkeypatch):
    monkeypatch.setattr(job.year_store, "load_wrap_map", AsyncMock(return_value=None))
    select, send = AsyncMock(return_value=ROWS), AsyncMock(return_value=True)
    with patch.object(supabase_ops, "select_strict", select), patch.object(mailer, "send_wrap_email", send):
        tally = await job.run(send=True, sleep=_no_sleep)
    assert tally == {"wrap_read_failed": 1}
    select.assert_not_called()
    send.assert_not_called()


@pytest.mark.asyncio
async def test_suppressed_addresses_are_skipped_and_left_alone():
    send, update = AsyncMock(return_value=True), AsyncMock(return_value=True)
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=ROWS)), \
            patch.object(supabase_ops, "update", update), \
            patch.object(mailer, "send_wrap_email", send), \
            patch.object(mailer, "suppressed_addresses", AsyncMock(return_value={"ada@example.com"})):
        tally = await job.run(send=True, load_wrap=_load, sleep=_no_sleep)
    assert tally == {"suppressed": 1, "sent": 1, "no_wrap": 1}
    assert [c.args[1] for c in send.await_args_list] == ["bob"]
    assert all(call.args[1]["id"] != "eq.1" for call in update.await_args_list)


@pytest.mark.asyncio
async def test_no_wrap_signups_get_the_why_email_only_on_a_final_status():
    rows = ROWS + [
        {"id": 4, "username": "privy", "email": "p@example.com", "locale": "tr", "status": "waiting"},
        {"id": 5, "username": "pending", "email": "q@example.com", "locale": "en", "status": "waiting"},
    ]
    statuses = {"nowrap": "empty", "privy": "private", "pending": "needs_rescrape"}
    nowrap = AsyncMock(return_value=True)
    update = AsyncMock(return_value=True)
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=rows)), \
            patch.object(supabase_ops, "update", update), \
            patch.object(mailer, "send_wrap_email", AsyncMock(return_value=True)), \
            patch.object(mailer, "send_nowrap_email", nowrap), \
            patch.object(mailer, "suppressed_addresses", AsyncMock(return_value=set())):
        tally = await job.run(send=True, load_wrap=_load, wrap_status=statuses.get, sleep=_no_sleep)
    assert tally == {"sent": 2, "sent_nowrap": 2, "no_wrap": 1}
    assert [c.args for c in nowrap.await_args_list] == [
        ("n@example.com", "nowrap", "en", "empty"),
        ("p@example.com", "privy", "tr", "private"),
    ]
    update.assert_any_await("year_requests", {"id": "eq.2"}, {"status": "sent", "email": "deleted-2"})
    assert all(call.args[1]["id"] != "eq.5" for call in update.await_args_list)  # not fetched yet: untouched


@pytest.mark.asyncio
async def test_no_wrap_emails_can_be_turned_off_and_dry_run_counts_them():
    statuses = {"nowrap": "empty"}
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=ROWS)):
        dry = await job.run(send=False, load_wrap=_load, wrap_status=statuses.get, sleep=_no_sleep)
        off = await job.run(send=False, load_wrap=_load, wrap_status=statuses.get, nowrap_emails=False, sleep=_no_sleep)
    assert dry == {"would_send": 2, "would_send_nowrap": 1}
    assert off == {"would_send": 2, "no_wrap": 1}


@pytest.mark.asyncio
async def test_limit_counts_emails_so_skipped_rows_never_block_the_next_batch():
    pending = [{"id": i, "username": f"later{i}", "email": f"{i}@example.com", "locale": "en", "status": "waiting"}
               for i in range(10, 13)]
    send = AsyncMock(return_value=True)
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=pending + ROWS)), \
            patch.object(supabase_ops, "update", AsyncMock(return_value=True)), \
            patch.object(mailer, "send_wrap_email", send):
        tally = await job.run(send=True, limit=1, load_wrap=_load, sleep=_no_sleep)
    assert tally == {"no_wrap": 3, "sent": 1}
    assert [c.args[1] for c in send.await_args_list] == ["ada"]


@pytest.mark.asyncio
async def test_quota_error_stops_the_run_and_leaves_the_row_waiting(monkeypatch):
    async def refuse(*_args):
        mailer.quota_exceeded = "daily_quota_exceeded"
        return False

    update = AsyncMock(return_value=True)
    monkeypatch.setattr(mailer, "quota_exceeded", None)
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=ROWS)), \
            patch.object(supabase_ops, "update", update), \
            patch.object(mailer, "send_wrap_email", refuse):
        tally = await job.run(send=True, load_wrap=_load, sleep=_no_sleep)
    assert tally == {"stopped_quota": 1}
    update.assert_not_called()


@pytest.mark.asyncio
async def test_five_failures_in_a_row_stop_the_run():
    rows = [{"id": i, "username": "ada", "email": f"{i}@example.com", "locale": "en", "status": "waiting"} for i in range(9)]
    send = AsyncMock(return_value=False)
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=rows)), \
            patch.object(supabase_ops, "update", AsyncMock(return_value=True)), \
            patch.object(mailer, "send_wrap_email", send):
        tally = await job.run(send=True, load_wrap=_load, sleep=_no_sleep)
    assert tally == {"failed": 5, "stopped_failures": 1}
    assert send.await_count == 5


@pytest.mark.asyncio
async def test_dry_run_preview_writes_samples_without_addresses(tmp_path, capsys):
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=ROWS)):
        await job.run(send=False, load_wrap=_load, wrap_status={"nowrap": "empty"}.get,
                      preview=tmp_path, sleep=_no_sleep)
    assert sorted(p.name for p in tmp_path.iterdir()) == ["nowrap-empty-en.html", "wrap-en.html", "wrap-tr.html"]
    printed = capsys.readouterr().out
    assert "languages: en=2, tr=1" in printed and "3 email(s) would go out" in printed
    assert "@example.com" not in printed + "".join(p.read_text() for p in tmp_path.iterdir())


@pytest.mark.parametrize("is_open", [False, None])
def test_send_refuses_while_the_wrap_page_is_closed(monkeypatch, is_open):
    run = AsyncMock()
    monkeypatch.setattr(type(job.settings), "supabase_enabled", property(lambda _: True))
    monkeypatch.setattr(type(job.settings), "mail_enabled", property(lambda _: True))
    monkeypatch.setattr(job, "wrap_page_open", AsyncMock(return_value=is_open))
    monkeypatch.setattr(job, "run", run)
    assert job.main(["--send"]) == 3
    run.assert_not_called()
    with pytest.raises(SystemExit):
        job.main(["--send", "--allow-closed-site"])  # only for a single test address


@pytest.mark.asyncio
@pytest.mark.parametrize("latest", ["failed", "scrape_blocked", "private", "empty"])
async def test_a_failed_refetch_does_not_cost_someone_their_stored_wrap(monkeypatch, latest):
    diary = {"ok": True, "entries": [{"title": "Heat"}], "stats": {"entry_count": 1}}
    first = {"username": "ada", "year": 2026, "detail_status": "ok", "payload": diary, "entry_count": 1}
    row = job.year_store.fold_wrap_results([first, {"username": "ada", "year": 2026, "detail_status": latest}])
    assert row["status"] != "ok" and row["payload"] == diary
    monkeypatch.setattr(job.year_store, "load_wrap_map", AsyncMock(return_value={"ada": row}))
    send, nowrap = AsyncMock(return_value=True), AsyncMock(return_value=True)
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=ROWS[:1])), \
            patch.object(supabase_ops, "update", AsyncMock(return_value=True)), \
            patch.object(mailer, "send_wrap_email", send), \
            patch.object(mailer, "send_nowrap_email", nowrap):
        tally = await job.run(send=True, sleep=_no_sleep)
    assert tally == {"sent": 1}
    nowrap.assert_not_called()


@pytest.mark.asyncio
async def test_waitlist_read_failure_is_not_an_empty_list():
    send = AsyncMock(return_value=True)
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=None)), \
            patch.object(mailer, "send_wrap_email", send):
        tally = await job.run(send=True, load_wrap=_load, sleep=_no_sleep)
    assert tally == {"waitlist_read_failed": 1}
    send.assert_not_called()


@pytest.mark.asyncio
async def test_a_failed_later_page_does_not_look_like_the_end():
    page = [{"id": i, "username": "ada", "email": "e", "locale": "en", "status": "waiting"} for i in range(job.PAGE)]
    with patch.object(supabase_ops, "select_strict", AsyncMock(side_effect=[page, None])):
        assert await job.load_rows() is None


@pytest.mark.asyncio
async def test_unsaved_sent_status_stops_the_run():
    send = AsyncMock(return_value=True)
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=ROWS)), \
            patch.object(supabase_ops, "update", AsyncMock(return_value=False)), \
            patch.object(mailer, "send_wrap_email", send), \
            patch.object(mailer, "suppressed_addresses", AsyncMock(return_value=set())):
        tally = await job.run(send=True, load_wrap=_load, sleep=_no_sleep)
    assert tally["sent_status_not_saved"] == 1
    assert send.await_count == 1


@pytest.mark.asyncio
async def test_real_send_stops_when_suppression_list_cannot_be_read():
    send, update = AsyncMock(return_value=True), AsyncMock(return_value=True)
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=ROWS)), \
            patch.object(supabase_ops, "update", update), \
            patch.object(mailer, "send_wrap_email", send), \
            patch.object(mailer, "send_nowrap_email", send), \
            patch.object(mailer, "suppressed_addresses", AsyncMock(return_value=None)):
        tally = await job.run(send=True, load_wrap=_load, sleep=_no_sleep)
    assert tally == {"suppression_read_failed": 1}
    send.assert_not_called()
    update.assert_not_called()


@pytest.mark.asyncio
async def test_clean_dry_run_does_not_print_the_suppression_fail_banner(capsys):
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=ROWS)):
        tally = await job.run(send=False, load_wrap=_load, sleep=_no_sleep)
    assert tally == {"would_send": 2, "no_wrap": 1}
    captured = capsys.readouterr()
    assert "FAIL:" not in captured.err
    assert "suppression_read_failed" not in captured.out


@pytest.mark.asyncio
async def test_dry_run_fails_loudly_when_suppression_list_cannot_be_read(capsys):
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=ROWS)), \
            patch.object(supabase_ops, "update", AsyncMock(return_value=True)), \
            patch.object(mailer, "suppressed_addresses", AsyncMock(return_value=None)):
        tally = await job.run(send=False, load_wrap=_load, sleep=_no_sleep)
    assert tally == {"would_send": 2, "no_wrap": 1, "suppression_read_failed": 1}
    captured = capsys.readouterr()
    assert "FAIL: Resend suppression list could not be read." in captured.err
    assert "restricted_api_key" in captured.err
    assert "NOT a clean check" in captured.err
    assert captured.err.count("FAIL:") >= 2
    assert "This dry run is not a clean check." in captured.err
    assert "suppression_read_failed=1" in captured.out
    assert "would send" in captured.out


def test_main_exits_nonzero_when_suppression_list_cannot_be_read(monkeypatch):
    from collections import Counter

    monkeypatch.setattr(type(job.settings), "supabase_enabled", property(lambda _: True))
    monkeypatch.setattr(type(job.settings), "mail_enabled", property(lambda _: True))
    monkeypatch.setattr(job, "wrap_page_open", AsyncMock(return_value=True))
    monkeypatch.setattr(job, "run", AsyncMock(return_value=Counter({"suppression_read_failed": 1})))
    assert job.main(["--send"]) == 1
    assert job.main([]) == 1


@pytest.mark.asyncio
async def test_empty_local_file_is_never_sent_as_zero_film_wrap(monkeypatch):
    empty_file = {"ok": True, "source": "diary_html", "entries": [], "stats": {"entry_count": 0}}
    stored = {
        "ada": {"status": "empty", "payload": None},
    }
    monkeypatch.setattr(job.year_store, "load_wrap_map", AsyncMock(return_value=stored))
    monkeypatch.setattr(job, "load_stored_year", lambda name, year: empty_file if name in ("ada", "nowrap") else None)
    send, nowrap = AsyncMock(return_value=True), AsyncMock(return_value=True)
    with patch.object(supabase_ops, "select_strict", AsyncMock(return_value=ROWS[:2])), \
            patch.object(supabase_ops, "update", AsyncMock(return_value=True)), \
            patch.object(mailer, "send_wrap_email", send), \
            patch.object(mailer, "send_nowrap_email", nowrap):
        tally = await job.run(send=False, sleep=_no_sleep)
    assert tally == {"would_send_nowrap": 1, "no_wrap": 1}
    send.assert_not_called()
