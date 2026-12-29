"""Hermetic checks for migration 020 (public access RPCs)."""
from pathlib import Path
import re

MIGRATIONS = Path(__file__).resolve().parents[1] / "migrations"
FUNCS = MIGRATIONS / "020_public_access_functions.sql"
ROLLBACK_020 = MIGRATIONS / "rollback_020_public_access.sql"


def _sql(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def test_020_only_defines_functions():
    sql = _sql(FUNCS)
    for fn in ("upsert_user_session", "finish_analysis_run", "sinefil_percentile"):
        assert f"function public.{fn}" in sql
    assert sql.count("security definer") >= 3
    assert "set search_path = public" in sql
    low = sql.lower()
    assert "revoke all on public." not in low
    assert "grant insert on public." not in low
    assert "create policy" not in low
    assert not re.search(r"(?im)^\s*(begin|commit|rollback|start transaction)\s*;", sql)


def test_finish_requires_session_owner_and_input_limits():
    sql = _sql(FUNCS)
    assert "and session_id = p_session_id" in sql
    # analysis_runs.id is uuid on mw_new; comparing it to a text parameter fails at call time.
    assert "where id = p_id::uuid" in sql
    assert "where id = p_id\n" not in sql
    assert "char_length(p_session_id) > 100" in sql
    assert "p_score < 0 or p_score > 100" in sql
    assert "pg_column_size(p_summary) > 200000" in sql


def test_rollback_020_drops_only_the_functions():
    rb20 = _sql(ROLLBACK_020).lower()
    assert "drop function if exists public.upsert_user_session" in rb20
    assert "drop policy" not in rb20
