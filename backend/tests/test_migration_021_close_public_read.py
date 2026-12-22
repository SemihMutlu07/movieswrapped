"""Hermetic checks for migration 021 (close public read on site tables)."""
from pathlib import Path
import re

MIGRATIONS = Path(__file__).resolve().parents[1] / "migrations"
CLOSE = MIGRATIONS / "021_close_public_read.sql"
ROLLBACK_021 = MIGRATIONS / "rollback_021_public_read.sql"


def _sql(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def test_021_enables_rls_and_closes_reads():
    sql = _sql(CLOSE).lower()
    for table in ("user_sessions", "feedback", "analysis_runs", "ops_runs"):
        assert f"alter table public.{table} enable row level security" in sql
        assert f"revoke all on public.{table} from anon, public" in sql
    assert "roles && array['anon', 'public']" in sql
    for table in ("user_sessions", "feedback", "analysis_runs"):
        assert f"grant insert on public.{table} to anon" in sql
    assert "insert on public.ops_runs to anon" not in sql
    assert "create or replace function" not in sql
    assert not re.search(r"(?im)^\s*(begin|commit|rollback|start transaction)\s*;", sql)


def test_rollback_021_restores_public_read():
    rb21 = _sql(ROLLBACK_021).lower()
    assert "grant all on public.analysis_runs" in rb21
    assert "create policy \"public read user sessions\"" in rb21
