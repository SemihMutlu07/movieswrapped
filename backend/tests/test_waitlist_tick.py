"""Hermetic tests for the opt-in laptop waitlist tick. No Letterboxd."""

from __future__ import annotations

import fcntl
import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

from app.services.diary_year import DiaryYearError
from scripts import waitlist_tick
from scripts.waitlist_tick import (
    BATCH_FLAGS,
    COOLDOWN,
    counts_only,
    main,
    run_tick,
)


NOW = datetime(2026, 1, 2, 12, 0, tzinfo=timezone.utc)


def _paths(tmp_path: Path) -> tuple[Path, Path]:
    folder = tmp_path / "_batch"
    folder.mkdir()
    return folder / "2026-batch.lock", folder / "2026-tick.json"


def _ok_result(**extra):
    body = {
        "dry_run": False,
        "targets": ["ada", "bob"],
        "rows": [{"username": "ada", "status": "ok"}],
        "stopped": None,
        "not_attempted": [],
        "held_back": [],
        "supabase_errors": [],
        "enrich": {"poster_blocked": False},
        "poster_check_ok": True,
    }
    body.update(extra)
    return body


def test_offline_exits_quietly_and_does_not_run(tmp_path, capsys):
    lock_file, status_file = _paths(tmp_path)
    called = []
    code = run_tick(
        online=lambda: False,
        runner=lambda _dry: called.append("ran") or _ok_result(),
        lock_file=lock_file,
        status_file=status_file,
    )
    assert code == 0
    assert called == []
    assert capsys.readouterr().out == ""
    assert not status_file.exists()


def test_tick_skips_quietly_when_manual_batch_holds_the_lock(tmp_path, monkeypatch, capsys):
    monkeypatch.setenv("YEAR_WRAPPED_DIR", str(tmp_path))
    lock_file, status_file = _paths(tmp_path)
    fd = os.open(lock_file, os.O_CREAT | os.O_RDWR, 0o644)
    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    called = []
    try:
        code = run_tick(
            online=lambda: True,
            runner=lambda _dry: called.append("ran") or _ok_result(),
            lock_file=lock_file,
            status_file=status_file,
        )
    finally:
        fcntl.flock(fd, fcntl.LOCK_UN)
        os.close(fd)
    assert code == 0
    assert called == []
    assert capsys.readouterr().out == ""
    assert waitlist_tick.lock_path() == lock_file


def test_second_tick_exits_when_lock_is_held(tmp_path):
    lock_file, status_file = _paths(tmp_path)
    fd = os.open(lock_file, os.O_CREAT | os.O_RDWR, 0o644)
    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    called = []
    try:
        code = run_tick(
            online=lambda: True,
            runner=lambda _dry: called.append("ran") or _ok_result(),
            lock_file=lock_file,
            status_file=status_file,
        )
    finally:
        fcntl.flock(fd, fcntl.LOCK_UN)
        os.close(fd)
    assert code == 0
    assert called == []


def test_cooldown_skips_until_six_hours_pass(tmp_path, capsys):
    lock_file, status_file = _paths(tmp_path)
    status_file.write_text(json.dumps({"blocked_until": "2026-01-02T17:00:00Z"}), encoding="utf-8")
    called = []
    code = run_tick(
        online=lambda: True,
        runner=lambda _dry: called.append("ran") or _ok_result(),
        clock=lambda: NOW,
        lock_file=lock_file,
        status_file=status_file,
    )
    assert code == 0
    assert called == []
    assert "cooling down until 2026-01-02T17:00:00Z" in capsys.readouterr().out

    later = NOW + COOLDOWN
    code = run_tick(
        online=lambda: True,
        runner=lambda _dry: called.append("ran") or _ok_result(),
        clock=lambda: later,
        lock_file=lock_file,
        status_file=status_file,
    )
    assert code == 0
    assert called == ["ran"]


def test_blocked_stop_starts_six_hour_cooldown_and_status_has_counts_only(tmp_path):
    lock_file, status_file = _paths(tmp_path)
    result = _ok_result(
        stopped="3 users in a row were blocked or failed",
        rows=[{"username": "secretuser", "status": "scrape_blocked"}],
        not_attempted=["lateruser"],
        targets=["secretuser", "lateruser"],
    )
    code = run_tick(
        online=lambda: True,
        runner=lambda _dry: result,
        clock=lambda: NOW,
        lock_file=lock_file,
        status_file=status_file,
    )
    assert code == 1
    stored = json.loads(status_file.read_text(encoding="utf-8"))
    assert stored["stopped"] is True
    assert stored["blocked_until"] == "2026-01-02T18:00:00Z"
    assert stored["targets"] == 2
    assert stored["rows"] == 1
    assert stored["not_attempted"] == 1
    dumped = json.dumps(stored)
    assert "secretuser" not in dumped
    assert "lateruser" not in dumped
    assert "username" not in dumped


def test_clean_run_does_not_start_cooldown(tmp_path):
    lock_file, status_file = _paths(tmp_path)
    code = run_tick(
        online=lambda: True,
        runner=lambda _dry: _ok_result(),
        clock=lambda: NOW,
        lock_file=lock_file,
        status_file=status_file,
    )
    assert code == 0
    stored = json.loads(status_file.read_text(encoding="utf-8"))
    assert "blocked_until" not in stored
    assert stored["exit"] == 0


def test_dry_run_does_not_write_status(tmp_path):
    lock_file, status_file = _paths(tmp_path)
    seen = []
    code = run_tick(
        dry_run=True,
        online=lambda: True,
        runner=lambda dry: seen.append(dry) or {"dry_run": True, "targets": ["ada"]},
        lock_file=lock_file,
        status_file=status_file,
    )
    assert code == 0
    assert seen == [True]
    assert not status_file.exists()


def test_render_refuses(monkeypatch):
    monkeypatch.setenv("RENDER", "true")
    assert run_tick(online=lambda: True, runner=lambda _dry: (_ for _ in ()).throw(AssertionError("ran"))) == 2


def test_default_run_uses_missing_only_waitlist_flags(monkeypatch):
    captured = {}

    def fake_batch(**kwargs):
        captured.update(kwargs)
        return {"dry_run": True, "targets": [], "rows": []}

    monkeypatch.setattr(waitlist_tick, "run_batch", fake_batch)
    result = waitlist_tick.default_run(True)
    assert result["dry_run"] is True
    assert captured["include_waitlist"] is True
    assert captured["missing_only"] is True
    assert captured["store"] == "both"
    assert captured["year"] == 2026
    assert captured["activity_fallback"] is False
    assert captured["force"] is False
    assert captured["seeds"] == []
    assert BATCH_FLAGS == ("--include-waitlist", "--year", "2026", "--store", "both", "--missing-only")


def test_cli_dry_run_flag(monkeypatch):
    monkeypatch.setattr(waitlist_tick, "run_tick", lambda dry_run=False: 0 if dry_run else 1)
    assert main(["--dry-run"]) == 0


def test_diary_error_exits_2(tmp_path, capsys):
    lock_file, status_file = _paths(tmp_path)

    def boom(_dry):
        raise DiaryYearError("supabase_unreadable", "nope")

    code = run_tick(
        online=lambda: True,
        runner=boom,
        lock_file=lock_file,
        status_file=status_file,
    )
    assert code == 2
    assert "supabase_unreadable" in capsys.readouterr().out
    assert not status_file.exists()


def test_counts_only_drops_usernames():
    body = counts_only(
        _ok_result(targets=["hidden"], rows=[{"username": "hidden", "status": "ok"}]),
        exit_code=0,
        blocked_until=None,
    )
    dumped = json.dumps(body)
    assert "hidden" not in dumped
    assert body["targets"] == 1
    assert body["rows"] == 1


def test_sample_units_stay_opt_in():
    root = Path(__file__).resolve().parents[2]
    service = (root / "docs" / "laptop" / "waitlist-tick.service").read_text(encoding="utf-8")
    timer = (root / "docs" / "laptop" / "waitlist-tick.timer").read_text(encoding="utf-8")
    assert "python3 -m scripts.waitlist_tick" in service
    assert "Nothing in this repo installs" in service
    assert "OnBootSec=5min" in timer
    assert "OnUnitActiveSec=30min" in timer
    assert "Persistent=true" in timer
    scripts = root / "scripts"
    assert not (scripts / "install-waitlist-tick.sh").exists()
    text = "\n".join(path.read_text(encoding="utf-8") for path in scripts.glob("*") if path.is_file())
    assert "waitlist-tick.timer" not in text
