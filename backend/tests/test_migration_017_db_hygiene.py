"""Hermetic checks for migration 017 (mw_new advisor hygiene)."""

from pathlib import Path

MIGRATION = (
    Path(__file__).resolve().parents[1] / "migrations" / "017_db_hygiene_advisor.sql"
)


def _sql() -> str:
    return MIGRATION.read_text(encoding="utf-8")


def test_migration_017_drops_duplicate_ops_runs_index():
    sql = _sql()
    assert "drop index if exists public.ops_runs_task_id_idx" in sql
    # Keep the 009-named index; do not drop it.
    assert "drop index if exists public.idx_ops_runs_task_id" not in sql
    assert "drop index if exists idx_ops_runs_task_id" not in sql


def test_migration_017_wraps_auth_jwt_in_select_initplan():
    sql = _sql()
    assert "(select auth.jwt() ->> 'email')" in sql
    assert "ops@movieswrapped.internal" in sql
    # Bare auth.jwt() must not remain in policy predicates (ignore comments).
    bare = [
        line
        for line in sql.splitlines()
        if "auth.jwt()" in line
        and "(select auth.jwt()" not in line
        and not line.lstrip().startswith("--")
    ]
    assert bare == [], bare


def test_migration_017_preserves_listed_policy_names_and_public_read():
    sql = _sql()
    for name in (
        "ops insert films",
        "ops update films",
        "ops delete films",
        "ops insert year wrapped",
        "ops update year wrapped",
        "ops delete year wrapped",
        "backend year requests all",
        "backend tasks all",
        "backend ops workers select",
        "backend ops workers insert",
        "backend ops workers update",
        "backend scrape cache all",
    ):
        assert f'drop policy if exists "{name}"' in sql
        assert f'create policy "{name}"' in sql
    # Public-read policies stay untouched (no drop/recreate in this file).
    assert "public read films" not in sql
    assert "public read year wrapped" not in sql


def test_migration_017_sets_search_path_on_set_updated_at():
    sql = _sql()
    assert "alter function public.set_updated_at() set search_path = public" in sql


def test_migration_017_is_idempotent_and_has_no_top_level_transaction():
    sql = _sql().lower()
    assert "if exists" in sql
    # Runner wraps the file; top-level begin/commit are forbidden.
    for line in sql.splitlines():
        stripped = line.strip()
        if stripped.startswith("--"):
            continue
        assert not stripped.startswith("begin"), line
        assert not stripped.startswith("commit"), line
