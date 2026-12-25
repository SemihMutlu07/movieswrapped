"""Safety cover for scripts/fix_posters.py and its shared poster cache.

Covers the five review findings: plan overwrite, rollback scope, target host
check, abort on Supabase errors, and the shared poster cache path/save.
"""

import argparse
import asyncio
import json
import threading

import httpx
import pytest

from app import supabase_ops
from app.config import settings
from app.services.diary_year import FetchedPage
from app.services.letterboxd_posters import (
    LetterboxdBlocked,
    PosterResolver,
    poster_cache_path,
    save_cache_file,
)

LB_URL = "https://a.ltrbxd.com/resized/film-poster/5/0/9/6/7/50967-heat-0-230-0-345-crop.jpg?v=1"
LB_URL_B = "https://a.ltrbxd.com/resized/film-poster/5/0/9/6/8/50968-fargo-0-230-0-345-crop.jpg?v=2"
TMDB_URL = "https://image.tmdb.org/t/p/w342/heat.jpg"
PLAN_HOST = "proj.supabase.co"


def _page(text="", status=200):
    return FetchedPage(status_code=status, text=text, headers={}, elapsed_ms=1, fetcher="test", url="u")


def _html(slug):
    return f'<img src="https://a.ltrbxd.com/resized/film-poster/1/2/3/12345-{slug}-0-600-0-900-crop.jpg?v=1">'


def _enable_ops(monkeypatch, url=f"https://{PLAN_HOST}"):
    monkeypatch.setattr(settings, "supabase_url", url)
    monkeypatch.setattr(settings, "supabase_anon_key", "anon-test-key")
    monkeypatch.setattr(settings, "supabase_ops_email", "ops@test.invalid")
    monkeypatch.setattr(settings, "supabase_ops_password", "test-password")


def _plan(rows, *, host=PLAN_HOST):
    body = {"generated_at": "2026-12-23T00:00:00Z", "counts": {"selected": len(rows)}, "rows": rows}
    if host is not None:
        body["target_host"] = host
    return body


def _row(slug, old_url=None, old_source=None):
    return {
        "slug": slug,
        "old_url": old_url,
        "old_source": old_source,
        "new_url": LB_URL,
        "new_source": "letterboxd",
        "verify_status": 200,
    }


# --- finding 1: the plan file is a rollback record ------------------------


def test_write_plan_refuses_to_overwrite_an_existing_plan(tmp_path):
    from scripts.fix_posters import PosterPlanError, write_plan

    path = tmp_path / "plan.json"
    path.write_text('{"rows": [], "sentinel": true}', encoding="utf-8")
    with pytest.raises(PosterPlanError):
        write_plan({"rows": [{"slug": "heat"}]}, path)
    assert json.loads(path.read_text(encoding="utf-8")) == {"rows": [], "sentinel": True}
    write_plan({"rows": [{"slug": "heat"}]}, path, overwrite=True)
    assert json.loads(path.read_text(encoding="utf-8"))["rows"] == [{"slug": "heat"}]


def _patch_dry_run(monkeypatch, resolve):
    from scripts import fix_posters

    monkeypatch.setattr(fix_posters, "public_credentials", lambda env_file=None: (f"https://{PLAN_HOST}", "anon"))
    monkeypatch.setattr(
        fix_posters, "read_films",
        lambda url, key, limit=None: [{"slug": "heat", "poster_url": TMDB_URL, "poster_source": "letterboxd"}],
    )
    monkeypatch.setattr(fix_posters, "verify_poster_url", lambda url: (200, "image/jpeg"))

    class _FakeResolver:
        def __init__(self, **kwargs):
            self.stats = {}

        def resolve(self, slug):
            return resolve(slug)

        def close(self):
            pass

    monkeypatch.setattr(fix_posters, "PosterResolver", _FakeResolver)


def test_dry_run_keeps_an_existing_plan_and_needs_overwrite_plan(monkeypatch, tmp_path, capsys):
    from scripts import fix_posters

    _patch_dry_run(monkeypatch, lambda slug: LB_URL)
    path = tmp_path / "plan.json"
    path.write_text('{"rows": [], "sentinel": true}', encoding="utf-8")
    assert fix_posters.main(["--plan", str(path)]) == 2
    assert json.loads(path.read_text(encoding="utf-8")) == {"rows": [], "sentinel": True}
    assert fix_posters.main(["--plan", str(path), "--overwrite-plan"]) == 0
    assert json.loads(path.read_text(encoding="utf-8"))["rows"][0]["slug"] == "heat"


def test_blocked_dry_run_writes_no_plan_and_keeps_the_old_one(monkeypatch, tmp_path, capsys):
    from scripts import fix_posters

    def blocked(slug):
        raise LetterboxdBlocked("challenged")

    _patch_dry_run(monkeypatch, blocked)
    fresh = tmp_path / "fresh.json"
    assert fix_posters.main(["--plan", str(fresh)]) == 2
    assert not fresh.exists()
    old = tmp_path / "old.json"
    old_text = '{"rows": [], "sentinel": true}'
    old.write_text(old_text, encoding="utf-8")
    assert fix_posters.main(["--plan", str(old), "--overwrite-plan"]) == 2
    assert old.read_text(encoding="utf-8") == old_text
    out = capsys.readouterr()
    assert "BLOCKED" in out.out
    assert "plan not written" in out.out


# --- finding 2: rollback touches only rows commit changed -----------------


def test_commit_records_applied_rows_and_rollback_restores_only_them(monkeypatch, tmp_path):
    from scripts.fix_posters import commit_plan, rollback_plan

    _enable_ops(monkeypatch)
    path = tmp_path / "plan.json"
    plan = _plan([
        _row("heat", TMDB_URL, "letterboxd"),
        _row("fargo", None, None),
        _row("up", TMDB_URL, "tmdb"),
    ])
    path.write_text(json.dumps(plan), encoding="utf-8")
    loaded = json.loads(path.read_text(encoding="utf-8"))
    calls = []

    async def update_one(table, match, values):
        calls.append(match)
        # "up" was already fixed by the running batch, so commit skips it.
        return match["slug"] != "eq.up"

    monkeypatch.setattr(supabase_ops, "update_one", update_one)
    result = commit_plan(loaded, path)
    assert result["applied"] == ["heat", "fargo"]
    assert [item["slug"] for item in result["skipped"]] == ["up"]
    saved = json.loads(path.read_text(encoding="utf-8"))
    assert saved["applied"] == ["heat", "fargo"]

    calls.clear()
    restored = rollback_plan(saved, path)
    assert restored["applied"] == ["fargo", "heat"]
    assert all(match["slug"] != "eq.up" for match in calls)
    assert {match["slug"] for match in calls} == {"eq.heat", "eq.fargo"}
    after = json.loads(path.read_text(encoding="utf-8"))
    assert after["applied"] == []


def test_rollback_refuses_a_plan_with_no_recorded_commit(monkeypatch, tmp_path):
    from scripts.fix_posters import PosterPlanError, rollback_plan

    _enable_ops(monkeypatch)
    with pytest.raises(PosterPlanError):
        rollback_plan(_plan([_row("heat", TMDB_URL, "letterboxd")]))


# --- finding 3: the plan must name the ops project ------------------------


def test_commit_and_rollback_abort_on_a_different_target_host(monkeypatch):
    from scripts.fix_posters import PosterPlanError, commit_plan, rollback_plan

    _enable_ops(monkeypatch)
    called = []

    async def update_one(table, match, values):
        called.append(match)
        return True

    monkeypatch.setattr(supabase_ops, "update_one", update_one)
    wrong = _plan([_row("heat", None, None)], host="other.supabase.co")
    wrong["applied"] = ["heat"]
    with pytest.raises(PosterPlanError):
        commit_plan(wrong)
    with pytest.raises(PosterPlanError):
        rollback_plan(wrong)
    assert called == []


def test_commit_aborts_when_the_plan_has_no_target_host(monkeypatch):
    from scripts.fix_posters import PosterPlanError, commit_plan

    _enable_ops(monkeypatch)
    with pytest.raises(PosterPlanError):
        commit_plan(_plan([_row("heat", None, None)], host=None))


# --- finding 4: a hard Supabase error stops the run -----------------------


class _FakeResponse:
    def __init__(self, status_code, payload=None):
        self.status_code = status_code
        self._payload = payload

    def json(self):
        if isinstance(self._payload, Exception):
            raise self._payload
        return self._payload


class _FakeClient:
    def __init__(self, response=None, error=None):
        self.response = response
        self.error = error
        self.patch_calls = 0

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return False

    async def patch(self, url, headers=None, params=None, json=None):
        self.patch_calls += 1
        if self.error is not None:
            raise self.error
        return self.response


def _patch_client(monkeypatch, fake):
    async def _client():
        return fake

    monkeypatch.setattr(supabase_ops, "_client", _client)


def test_update_one_raises_on_a_transport_error(monkeypatch):
    _enable_ops(monkeypatch)
    _patch_client(monkeypatch, _FakeClient(error=httpx.ConnectError("no route")))
    with pytest.raises(supabase_ops.SupabaseOpsError):
        asyncio.run(supabase_ops.update_one("films", {"slug": "eq.heat"}, {"poster_url": LB_URL}))


def test_update_one_raises_on_an_http_error(monkeypatch):
    _enable_ops(monkeypatch)
    _patch_client(monkeypatch, _FakeClient(response=_FakeResponse(401, {"message": "bad jwt"})))
    with pytest.raises(supabase_ops.SupabaseOpsError):
        asyncio.run(supabase_ops.update_one("films", {"slug": "eq.heat"}, {"poster_url": LB_URL}))


def test_update_one_raises_on_an_auth_failure(monkeypatch):
    _enable_ops(monkeypatch)

    async def _broken_client():
        raise httpx.ConnectError("dns")

    monkeypatch.setattr(supabase_ops, "_client", _broken_client)
    with pytest.raises(supabase_ops.SupabaseOpsError):
        asyncio.run(supabase_ops.update_one("films", {"slug": "eq.heat"}, {"poster_url": LB_URL}))


def test_update_one_returns_false_for_zero_or_many_rows(monkeypatch):
    _enable_ops(monkeypatch)
    _patch_client(monkeypatch, _FakeClient(response=_FakeResponse(200, [])))
    assert asyncio.run(supabase_ops.update_one("films", {"slug": "eq.heat"}, {})) is False
    _patch_client(monkeypatch, _FakeClient(response=_FakeResponse(200, [{"slug": "a"}, {"slug": "b"}])))
    assert asyncio.run(supabase_ops.update_one("films", {"slug": "eq.heat"}, {})) is False
    _patch_client(monkeypatch, _FakeClient(response=_FakeResponse(200, [{"slug": "a"}])))
    assert asyncio.run(supabase_ops.update_one("films", {"slug": "eq.heat"}, {})) is True


def test_apply_stops_on_the_first_hard_error():
    from scripts.fix_posters import _apply

    calls = []

    async def update_one(table, match, values):
        calls.append(match["slug"])
        if match["slug"] == "eq.fargo":
            raise supabase_ops.SupabaseOpsError("Supabase auth failed with HTTP 401")
        return True

    rows = [_row("heat"), _row("fargo"), _row("up")]
    result = asyncio.run(_apply(rows, forward=True, update_one=update_one))
    assert result["applied"] == ["heat"]
    assert result["aborted"] == "Supabase auth failed with HTTP 401"
    assert calls == ["eq.heat", "eq.fargo"]


def test_commit_cli_reports_abort_and_keeps_applied_rows(monkeypatch, tmp_path, capsys):
    from scripts import fix_posters

    _enable_ops(monkeypatch)
    path = tmp_path / "plan.json"
    path.write_text(json.dumps(_plan([_row("heat"), _row("fargo")])), encoding="utf-8")

    async def update_one(table, match, values):
        if match["slug"] == "eq.fargo":
            raise supabase_ops.SupabaseOpsError("Supabase answered HTTP 503 for films")
        return True

    monkeypatch.setattr(supabase_ops, "update_one", update_one)
    assert fix_posters.main(["--commit", "--plan", str(path)]) == 2
    saved = json.loads(path.read_text(encoding="utf-8"))
    assert saved["applied"] == ["heat"]
    err = capsys.readouterr().err
    assert "ABORTED" in err
    assert "no single matching films row" not in capsys.readouterr().err


# --- finding 5: shared poster cache path and safe saves -------------------


def _dry_run_args(**overrides):
    base = {"env_file": None, "limit": None, "slug": None, "cache": None, "delay": 0.0, "no_verify": True}
    base.update(overrides)
    return argparse.Namespace(**base)


def test_dry_run_honors_the_cache_env_var(monkeypatch, tmp_path):
    from scripts import fix_posters

    seen = {}

    class _FakeResolver:
        def __init__(self, **kwargs):
            seen.update(kwargs)
            self.stats = {}

        def resolve(self, slug):
            return None

        def close(self):
            pass

    monkeypatch.setattr(fix_posters, "public_credentials", lambda env_file=None: (f"https://{PLAN_HOST}", "anon"))
    monkeypatch.setattr(fix_posters, "read_films", lambda url, key, limit=None: [])
    monkeypatch.setattr(fix_posters, "PosterResolver", _FakeResolver)
    custom = tmp_path / "elsewhere.json"
    monkeypatch.setenv("LETTERBOXD_POSTER_CACHE", str(custom))
    fix_posters.run_dry_run(_dry_run_args())
    assert seen["cache_path"] == custom
    explicit = tmp_path / "explicit.json"
    fix_posters.run_dry_run(_dry_run_args(cache=str(explicit)))
    assert seen["cache_path"] == explicit


def test_poster_cache_path_falls_back_to_the_shared_default(monkeypatch):
    monkeypatch.delenv("LETTERBOXD_POSTER_CACHE", raising=False)
    path = poster_cache_path()
    assert path.parts[-2:] == ("tmdb_cache", "letterboxd_posters.json")


def test_two_resolvers_sharing_a_cache_keep_both_sets_of_posters(tmp_path):
    path = tmp_path / "cache.json"
    first = PosterResolver(fetch=lambda u, t: _page(_html("aaa")), delay=0, sleeper=lambda _s: None, cache_path=path)
    second = PosterResolver(fetch=lambda u, t: _page(_html("bbb")), delay=0, sleeper=lambda _s: None, cache_path=path)
    assert first.resolve("aaa")
    first.close()
    assert second.resolve("bbb")
    second.close()
    saved = json.loads(path.read_text(encoding="utf-8"))
    assert set(saved) == {"aaa", "bbb"}
    assert [p.name for p in tmp_path.iterdir() if p.name.endswith(".tmp")] == []


def test_concurrent_cache_saves_keep_every_entry(tmp_path):
    path = tmp_path / "cache.json"
    barrier = threading.Barrier(8)

    def worker(index):
        barrier.wait()
        for step in range(5):
            url = f"https://a.ltrbxd.com/resized/film-poster/1/{index}-{step}-0-230-0-345-crop.jpg"
            assert save_cache_file(path, {f"s{index}-{step}": url})

    threads = [threading.Thread(target=worker, args=(i,)) for i in range(8)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    saved = json.loads(path.read_text(encoding="utf-8"))
    assert len(saved) == 40


def test_cache_save_failure_does_not_break_resolver_close(tmp_path):
    blocker = tmp_path / "not-a-dir"
    blocker.write_text("x", encoding="utf-8")
    resolver = PosterResolver(
        fetch=lambda u, t: _page(_html("aaa")),
        delay=0,
        sleeper=lambda _s: None,
        cache_path=blocker / "cache.json",
    )
    assert resolver.resolve("aaa")
    resolver.close()
