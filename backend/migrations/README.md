# Migrations

SQL files here are applied to Supabase **mw_new** by the **DB migrations** GitHub Actions workflow (`.github/workflows/db-migrations.yml`), not by hand in the SQL Editor.

## Writing a migration

- Name it with the next 3-digit number: `016_short_name.sql`.
- Backwards-compatible only: new columns are nullable or have defaults.
- Make it idempotent where you can (`if not exists`, `on conflict do nothing`).
- No top-level `BEGIN`/`COMMIT`. The runner wraps each file in one transaction with its tracking row; `begin` inside a `do $$ ... $$` block is fine.
- Never edit a file after it has been applied. Write a new one. (The runner warns if an applied file's checksum changes, and does not re-run it.)

## Running migrations

1. Merge the PR with the migration into `main`. The workflow only runs from `main`, so only reviewed SQL reaches production.
2. Run the workflow with `mode = plan` and check the list of pending files.
3. Run it again with `mode = apply`.

From the GitHub UI: Actions → DB migrations → Run workflow.

From a bot or the CLI:

```sh
gh workflow run db-migrations.yml -R SemihMutlu07/movieswrapped -f mode=plan
gh workflow run db-migrations.yml -R SemihMutlu07/movieswrapped -f mode=apply
# or REST:
gh api repos/SemihMutlu07/movieswrapped/actions/workflows/db-migrations.yml/dispatches \
  -f ref=main -f 'inputs[mode]=apply'
```

The run log and the job summary list what was applied. The database keeps its own record in `public.schema_migrations` (filename, checksum, applied_at, applied_by, baseline). RLS is on and anon/authenticated have no grants, so the public API cannot see that table.

## Setup (once)

- Repo secret `SUPABASE_DB_URL`: the **Session pooler** connection string from Supabase (Project Settings → Database → Connection string), with the database password filled in.
- First run: `mode = apply`, `baseline_through = 015`. This records 001–015 as already applied without running them; the runner refuses to apply anything until a baseline exists, because some old files (e.g. 009) delete rows. Files with a higher number, or ones added later with a lower number that are not in the table yet (e.g. 014 from #190), run normally.

## Running locally

```sh
DATABASE_URL='postgresql://...' scripts/apply_migrations.sh plan
DATABASE_URL='postgresql://...' scripts/apply_migrations.sh apply
```
