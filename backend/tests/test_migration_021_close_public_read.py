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


PRE_021_POLICIES = {
    ("user_sessions", "Allow anon insert user_sessions", "insert"),
    ("user_sessions", "Allow anon select user_sessions", "select"),
    ("user_sessions", "Allow anon update user_sessions", "update"),
    ("feedback", "Allow anon insert feedback", "insert"),
    ("feedback", "Allow anon select feedback", "select"),
    ("analysis_runs", "Allow anon insert analysis_runs", "insert"),
    ("analysis_runs", "Allow anon select analysis_runs", "select"),
    ("analysis_runs", "Allow anon update analysis_runs", "update"),
    ("ops_runs", "ops_runs_anon_all", "all"),
    ("ops_runs", "ops_runs_anon_insert", "insert"),
    ("ops_runs", "ops_runs_anon_select", "select"),
}


def test_rollback_021_restores_exact_pre_021_policies():
    rb21 = _sql(ROLLBACK_021)
    created = set(
        (t, n, c.lower())
        for n, t, c in re.findall(
            r'create policy "([^"]+)" on public\.(\w+)\s+as permissive for (\w+) to anon', rb21
        )
    )
    assert created == PRE_021_POLICIES
    assert rb21.lower().count("create policy") == len(PRE_021_POLICIES)


def test_rollback_021_removes_what_021_added_and_never_widens_public():
    low = _sql(ROLLBACK_021).lower()
    for name, table in re.findall(r'create policy "([^"]+)" on public\.(\w+)', _sql(CLOSE).lower()):
        assert f'drop policy if exists "{name}" on public.{table}' in low
    for table in ("user_sessions", "feedback", "analysis_runs", "ops_runs"):
        assert f"grant all on public.{table} to anon;" in low
    assert "to anon, public" not in low
    assert "to public" not in low
    assert "authenticated" not in re.sub(r"(?m)^--.*$", "", low)
    assert "emergency only" in low


def test_rollback_files_are_not_forward_migrations():
    for path in MIGRATIONS.glob("rollback_*.sql"):
        assert not re.match(r"^\d{3}_", path.name)
