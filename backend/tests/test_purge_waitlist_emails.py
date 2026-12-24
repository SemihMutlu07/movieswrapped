from __future__ import annotations

from datetime import date, datetime
from unittest.mock import AsyncMock

import pytest

from app import supabase_ops
from scripts import purge_waitlist_emails as job

ROWS = [
    {"id": 1, "email": "deleted-1", "status": "sent"},
    {"id": 2, "email": "removed-2", "status": "removed"},
    {"id": 3, "email": "fan@example.com", "status": "waiting"},
    {"id": 4, "email": "bad@example.com", "status": "failed"},
]
UNTIL = datetime(2027, 1, 2, tzinfo=job.ISTANBUL)


@pytest.fixture
def db(monkeypatch):
    update = AsyncMock(return_value=True)
    select = AsyncMock(return_value=ROWS)
    monkeypatch.setattr(supabase_ops, "select_strict", select)
    monkeypatch.setattr(supabase_ops, "update", update)
    monkeypatch.setattr(type(job.settings), "supabase_enabled", property(lambda _: True))
    return select, update


@pytest.mark.asyncio
async def test_dry_run_changes_nothing_and_prints_no_address(db, capsys):
    tally = await job.run(until=UNTIL, commit=False)
    assert tally == {"already_deleted": 2, "would_delete": 2}
    db[1].assert_not_called()
    assert "@example.com" not in capsys.readouterr().out
    assert db[0].await_args.args[1]["created_at"] == "lt.2027-01-01T21:00:00+00:00"


@pytest.mark.asyncio
async def test_commit_replaces_only_real_addresses(db):
    tally = await job.run(until=UNTIL, commit=True)
    assert tally["deleted"] == 2
    assert [call.args[1:] for call in db[1].await_args_list] == [
        ({"id": "eq.3"}, {"email": "deleted-3"}), ({"id": "eq.4"}, {"email": "deleted-4"})]


def test_refuses_to_delete_before_the_drop(db):
    assert job.main(["--commit"], today=date(2026, 12, 24)) == 3
    assert job.main(["--commit"], today=date(2026, 12, 31)) == 3
    assert job.main(["--commit"], today=date(2027, 1, 1)) == 3
    db[1].assert_not_called()
    assert job.main(["--commit"], today=date(2027, 1, 5)) == 0


def test_failed_read_is_an_error(db):
    db[0].return_value = None
    assert job.main([], today=date(2027, 1, 5)) == 1
