#!/usr/bin/env bash
# Apply pending SQL migrations from backend/migrations/ to a Postgres database.
#
# Usage:
#   DATABASE_URL=... scripts/apply_migrations.sh plan    # list what would run (read-only)
#   DATABASE_URL=... scripts/apply_migrations.sh apply   # run pending migrations
#
# Optional env:
#   BASELINE_THROUGH  3-digit prefix (e.g. 015). Files up to and including this
#                     number that are not yet tracked are recorded as applied
#                     WITHOUT running them. Needed once, on the first run against
#                     a database whose migrations were applied by hand.
#   APPLIED_BY        free text stored with each row (who/which CI run).
#   MIGRATIONS_DIR    defaults to backend/migrations.
#
# Applied files are tracked in public.schema_migrations. Each migration runs in
# its own transaction together with its tracking row, so a failure leaves
# nothing half-applied and nothing recorded. Migrations must not contain their
# own top-level BEGIN/COMMIT.

set -euo pipefail

MODE="${1:-plan}"
DIR="${MIGRATIONS_DIR:-backend/migrations}"
BASELINE="${BASELINE_THROUGH:-}"
APPLIED_BY="${APPLIED_BY:-$(whoami)@$(hostname)}"

: "${DATABASE_URL:?DATABASE_URL is not set}"

if [[ "$MODE" != "plan" && "$MODE" != "apply" ]]; then
  echo "error: mode must be 'plan' or 'apply' (got '$MODE')" >&2
  exit 2
fi
if [[ -n "$BASELINE" && ! "$BASELINE" =~ ^[0-9]{3}$ ]]; then
  echo "error: BASELINE_THROUGH must be a 3-digit prefix like 015 (got '$BASELINE')" >&2
  exit 2
fi

psql_q() { psql "$DATABASE_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }

shopt -s nullglob
files=()
for f in "$DIR"/[0-9][0-9][0-9]_*.sql; do files+=("$(basename "$f")"); done
if [[ ${#files[@]} -eq 0 ]]; then
  echo "error: no migration files found in $DIR" >&2
  exit 1
fi

# Refuse files that manage their own transaction; the runner wraps each one.
bad=0
for f in "${files[@]}"; do
  if grep -qEi '^[[:space:]]*(begin|commit|rollback|start[[:space:]]+transaction)[[:space:]]*;' "$DIR/$f"; then
    echo "error: $f has a top-level BEGIN/COMMIT; remove it (the runner wraps each file in a transaction)" >&2
    bad=1
  fi
done
[[ $bad -eq 0 ]] || exit 1

table_exists="$(psql_q -tAc "select to_regclass('public.schema_migrations') is not null")"
declare -A applied_sum=()
if [[ "$table_exists" == "t" ]]; then
  while IFS='|' read -r name sum; do
    [[ -n "$name" ]] && applied_sum["$name"]="$sum"
  done < <(psql_q -tA -F '|' -c "select filename, coalesce(checksum,'') from public.schema_migrations")
fi

if [[ ${#applied_sum[@]} -eq 0 && -z "$BASELINE" && "$MODE" == "apply" ]]; then
  cat >&2 <<'EOF'
error: nothing is tracked in public.schema_migrations yet.
The existing migrations were applied by hand, so re-running them could repeat
destructive steps (e.g. 009 deletes rows). Run once with BASELINE_THROUGH set to
the last migration already on this database (e.g. 015).
EOF
  exit 1
fi

baseline_files=()
pending=()
for f in "${files[@]}"; do
  sum="$(sha256sum "$DIR/$f" | cut -c1-64)"
  if [[ -n "${applied_sum[$f]+x}" ]]; then
    if [[ -n "${applied_sum[$f]}" && "${applied_sum[$f]}" != "$sum" ]]; then
      echo "warning: $f changed since it was applied (checksum differs); it will NOT be re-run" >&2
    fi
    continue
  fi
  if [[ -n "$BASELINE" && "${f:0:3}" -le "$((10#$BASELINE))" ]]; then
    baseline_files+=("$f")
  else
    pending+=("$f")
  fi
done

echo "Tracked as applied: ${#applied_sum[@]}"
echo "Baseline (record only, not run): ${#baseline_files[@]}"
for f in "${baseline_files[@]}"; do echo "  = $f"; done
echo "Pending (will run): ${#pending[@]}"
for f in "${pending[@]}"; do echo "  + $f"; done

if [[ "$MODE" == "plan" ]]; then
  echo "Plan only; nothing was changed."
  exit 0
fi

# Tracking table. RLS on with no policies and grants revoked, so the public
# API (anon/authenticated) cannot read or write it.
psql_q <<'SQL'
set client_min_messages = warning;
create table if not exists public.schema_migrations (
  filename   text primary key,
  checksum   text,
  applied_at timestamptz not null default now(),
  applied_by text,
  baseline   boolean not null default false
);
alter table public.schema_migrations enable row level security;
revoke all on public.schema_migrations from anon, authenticated;
SQL

for f in "${baseline_files[@]}"; do
  sum="$(sha256sum "$DIR/$f" | cut -c1-64)"
  psql_q -v fn="$f" -v sum="$sum" -v by="$APPLIED_BY" <<'SQL'
insert into public.schema_migrations (filename, checksum, applied_by, baseline)
values (:'fn', :'sum', :'by', true)
on conflict (filename) do nothing;
SQL
  echo "recorded baseline: $f"
done

for f in "${pending[@]}"; do
  sum="$(sha256sum "$DIR/$f" | cut -c1-64)"
  echo "applying: $f"
  # ON_ERROR_STOP ends the session on the first error, which rolls back the
  # open transaction, so the file and its tracking row land together or not at all.
  psql_q -v fn="$f" -v sum="$sum" -v by="$APPLIED_BY" -v path="$DIR/$f" <<'SQL'
begin;
\i :path
insert into public.schema_migrations (filename, checksum, applied_by)
values (:'fn', :'sum', :'by');
commit;
SQL
  echo "applied:  $f"
done

echo "Done. Applied ${#pending[@]}, baselined ${#baseline_files[@]}."
