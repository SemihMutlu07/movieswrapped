"""Hermetic checks for migration 018 (auth_rls_initplan select form)."""

from pathlib import Path

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "migrations"
    / "018_rls_initplan_select_auth_jwt.sql"
)

POLICY_NAMES = (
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
)


def _sql() -> str:
    return MIGRATION.read_text(encoding="utf-8")


def test_migration_018_uses_select_auth_jwt_then_email():
    sql = _sql()
    assert "((select auth.jwt()) ->> 'email')" in sql
    assert "ops@movieswrapped.internal" in sql
    # Reject the incorrect 017-style wrap in policy predicates (ignore comments).
    bad = [
        line
        for line in sql.splitlines()
        if "(select auth.jwt() ->> 'email')" in line
        and not line.lstrip().startswith("--")
    ]
    assert bad == [], bad


def test_migration_018_preserves_listed_policy_names_and_public_read():
    sql = _sql()
    for name in POLICY_NAMES:
        assert f'drop policy if exists "{name}"' in sql
        assert f'create policy "{name}"' in sql
    assert "public read films" not in sql
    assert "public read year wrapped" not in sql


def test_migration_018_is_idempotent_and_has_no_top_level_transaction():
    sql = _sql().lower()
    assert "if exists" in sql
    for line in sql.splitlines():
        stripped = line.strip()
        if stripped.startswith("--"):
            continue
        assert not stripped.startswith("begin"), line
        assert not stripped.startswith("commit"), line
