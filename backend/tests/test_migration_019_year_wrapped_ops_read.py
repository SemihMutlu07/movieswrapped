"""Hermetic checks for migration 019 (year_wrapped readable by the ops login only)."""

from pathlib import Path

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "migrations"
    / "019_year_wrapped_ops_read_only.sql"
)


def _statements() -> str:
    sql = MIGRATION.read_text(encoding="utf-8")
    return "\n".join(line for line in sql.splitlines() if not line.lstrip().startswith("--"))


def test_drops_public_read_on_year_wrapped():
    sql = _statements()
    assert 'drop policy if exists "public read year wrapped" on public.year_wrapped;' in sql
    assert "to anon" not in sql
    assert "using (true)" not in sql


def test_adds_ops_only_select():
    sql = _statements()
    assert 'create policy "ops read year wrapped" on public.year_wrapped' in sql
    assert "for select to authenticated" in sql
    assert "((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal'" in sql


def test_leaves_films_and_transactions_alone():
    sql = _statements().lower()
    assert "public.films" not in sql
    assert "begin;" not in sql and "commit;" not in sql
