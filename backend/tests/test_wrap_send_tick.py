"""Tests for the guarded laptop auto-send tick (scripts.wrap_send_tick)."""

from __future__ import annotations

import fcntl
import json
import os
from collections import Counter
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock

from app.config import settings
from scripts import wrap_send_tick as tick

NOW = datetime(2027, 1, 1, 13, 0, 0, tzinfo=timezone.utc)
HEALTH_OK = {"checked": 100, "delivered": 99, "bounced": 1, "complained": 0}


def _enable_creds(monkeypatch):
    monkeypatch.setattr(type(settings), "supabase_enabled", property(lambda _: True))
    monkeypatch.setattr(type(settings), "mail_enabled", property(lambda _: True))


def test_refuses_on_render(monkeypatch, tmp_path):
    monkeypatch.setenv("RENDER", "true")
    runner = MagicMock()
    code = tick.run_tick(runner=runner, lock_file=tmp_path / "l", status_file=tmp_path / "s.json")
    assert code == 2
    runner.assert_not_called()


def test_exits_quietly_after_sunset(monkeypatch, tmp_path):
    _enable_creds(monkeypatch)
    runner = MagicMock()
    code = tick.run_tick(
        clock=lambda: tick.SUNSET_UTC,
        online=lambda: True,
        runner=runner,
        lock_file=tmp_path / "l",
        status_file=tmp_path / "s.json",
    )
    assert code == 0
    runner.assert_not_called()


def test_exits_quietly_when_offline_or_locked(monkeypatch, tmp_path):
    _enable_creds(monkeypatch)
    runner = MagicMock()
    assert tick.run_tick(
        clock=lambda: NOW, online=lambda: False, runner=runner,
        lock_file=tmp_path / "l", status_file=tmp_path / "s.json",
    ) == 0

    lock = tmp_path / "l"
    fd = os.open(lock, os.O_CREAT | os.O_RDWR, 0o600)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        assert tick.run_tick(
            clock=lambda: NOW, online=lambda: True, runner=runner,
            lock_file=lock, status_file=tmp_path / "s.json",
        ) == 0
    finally:
        fcntl.flock(fd, fcntl.LOCK_UN)
        os.close(fd)
    runner.assert_not_called()


def test_stops_when_bounce_or_complaint_threshold_tripped(monkeypatch, tmp_path):
    _enable_creds(monkeypatch)
    runner = MagicMock()
    status = tmp_path / "s.json"

    bad_bounce = {"checked": 100, "delivered": 96, "bounced": 4, "complained": 0}
    code = tick.run_tick(
        clock=lambda: NOW, online=lambda: True, site_open=lambda: True,
        health_check=lambda: bad_bounce, runner=runner,
        lock_file=tmp_path / "l", status_file=status,
    )
    assert code == 1
    runner.assert_not_called()
    saved = json.loads(status.read_text())
    assert saved["reason"] == "bounce_pause" and saved["blocked_until"]

    # Cooldown prevents immediate retry
    code2 = tick.run_tick(
        clock=lambda: NOW + timedelta(hours=1), online=lambda: True, site_open=lambda: True,
        health_check=lambda: HEALTH_OK, runner=runner,
        lock_file=tmp_path / "l", status_file=status,
    )
    assert code2 == 0
    runner.assert_not_called()

    # Spam complaint triggers complaint_pause after cooldown expires
    bad_complaint = {"checked": 100, "delivered": 99, "bounced": 0, "complained": 1}
    code3 = tick.run_tick(
        clock=lambda: NOW + timedelta(hours=7), online=lambda: True, site_open=lambda: True,
        health_check=lambda: bad_complaint, runner=runner,
        lock_file=tmp_path / "l", status_file=status,
    )
    assert code3 == 1
    assert json.loads(status.read_text())["reason"] == "complaint_pause"


def test_fails_closed_when_site_closed_or_health_unreadable(monkeypatch, tmp_path):
    _enable_creds(monkeypatch)
    runner = MagicMock()
    s1 = tmp_path / "s1.json"
    assert tick.run_tick(
        clock=lambda: NOW, online=lambda: True, site_open=lambda: False,
        health_check=lambda: HEALTH_OK, runner=runner,
        lock_file=tmp_path / "l", status_file=s1,
    ) == 3
    assert json.loads(s1.read_text())["reason"] == "site_closed"

    s2 = tmp_path / "s2.json"
    assert tick.run_tick(
        clock=lambda: NOW, online=lambda: True, site_open=lambda: True,
        health_check=lambda: None, runner=runner,
        lock_file=tmp_path / "l", status_file=s2,
    ) == 1
    assert json.loads(s2.read_text())["reason"] == "resend_health_unreadable"
    runner.assert_not_called()


def test_sent_status_not_saved_latches_permanent_manual_reset(monkeypatch, tmp_path):
    _enable_creds(monkeypatch)
    status = tmp_path / "s.json"
    runner = MagicMock(return_value=Counter({"sent": 1, "sent_status_not_saved": 1}))
    assert tick.run_tick(
        clock=lambda: NOW, online=lambda: True, site_open=lambda: True,
        health_check=lambda: HEALTH_OK, runner=runner,
        lock_file=tmp_path / "l", status_file=status,
    ) == 1
    saved = json.loads(status.read_text())
    assert saved["manual_reset_required"] is True

    # Even days later, refuses to run until manually cleared
    runner.reset_mock()
    assert tick.run_tick(
        clock=lambda: NOW + timedelta(days=3), online=lambda: True, site_open=lambda: True,
        health_check=lambda: HEALTH_OK, runner=runner,
        lock_file=tmp_path / "l", status_file=status,
    ) == 1
    runner.assert_not_called()


def test_clean_send_passes_limit_and_isolated_single_failure_does_not_cooldown(monkeypatch, tmp_path):
    _enable_creds(monkeypatch)
    status = tmp_path / "s.json"
    runner = MagicMock(return_value=Counter({"sent": 42, "sent_nowrap": 3, "failed": 1, "no_wrap": 200}))
    assert tick.run_tick(
        limit=250, clock=lambda: NOW, online=lambda: True, site_open=lambda: True,
        health_check=lambda: HEALTH_OK, runner=runner,
        lock_file=tmp_path / "l", status_file=status,
    ) == 0
    runner.assert_called_once_with(False, 250)
    saved = json.loads(status.read_text())
    assert saved["sent"] == 42 and saved["sent_nowrap"] == 3 and saved["failed"] == 1
    assert "blocked_until" not in saved
    assert "manual_reset_required" not in saved
