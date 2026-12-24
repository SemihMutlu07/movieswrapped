"""Regression: BASELINE_THROUGH=016 must not treat 019 as bad octal."""
import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_plan_with_baseline_016_lists_019_as_pending(tmp_path):
    migr = tmp_path / "migrations"
    migr.mkdir()
    for name in ("016_a.sql", "019_b.sql"):
        (migr / name).write_text("select 1;\n")
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    fake_psql = bin_dir / "psql"
    fake_psql.write_text("#!/usr/bin/env bash\nexit 0\n")
    fake_psql.chmod(0o755)
    env = os.environ.copy()
    env["PATH"] = f"{bin_dir}:{env['PATH']}"
    env["DATABASE_URL"] = "postgresql://unused"
    env["BASELINE_THROUGH"] = "016"
    env["MIGRATIONS_DIR"] = str(migr)
    result = subprocess.run(
        ["bash", str(ROOT / "scripts" / "apply_migrations.sh"), "plan"],
        capture_output=True, text=True, env=env,
    )
    assert result.returncode == 0, result.stderr
    assert "019_b.sql" in result.stdout
    assert "value too great for base" not in result.stderr
