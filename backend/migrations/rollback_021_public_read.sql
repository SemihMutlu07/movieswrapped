-- Rollback for migration 021. EMERGENCY ONLY.
-- WARNING: this reopens public (anon) read and write on user_sessions, feedback,
-- analysis_runs and ops_runs. Use it only if 021 breaks the live site and the
-- site cannot be fixed forward quickly. Close the tables again as soon as possible.
--
-- Restores exactly the pre-021 state read from live mw_new on 29 Dec 2026:
--   * the 11 anon policies below (same names, commands, roles, permissive,
--     using and with check),
--   * full table privileges for anon on the four tables (anon had ALL before 021),
--   * no privileges for PUBLIC (PUBLIC had none before 021, so none are granted),
--   * no column privileges (none existed),
--   * row level security stays enabled (it was already enabled before 021).
-- Removes everything 021 added: the three anon insert policies and the three
-- ops policies on ops_runs. authenticated and service_role privileges are not
-- touched by 021, so they are not touched here either.
--
-- Does not drop the 020 RPCs (use rollback_020_public_access.sql for those, after 021 is rolled back).
-- Not a forward migration: the runner only picks files named NNN_*.sql.
-- Idempotent. No top-level BEGIN/COMMIT; run with psql --single-transaction.

drop policy if exists "anon insert user sessions" on public.user_sessions;
drop policy if exists "anon insert feedback" on public.feedback;
drop policy if exists "anon insert analysis runs" on public.analysis_runs;
drop policy if exists "backend ops select" on public.ops_runs;
drop policy if exists "backend ops insert" on public.ops_runs;
drop policy if exists "backend ops delete" on public.ops_runs;

grant all on public.user_sessions to anon;
grant all on public.feedback to anon;
grant all on public.analysis_runs to anon;
grant all on public.ops_runs to anon;

drop policy if exists "Allow anon insert user_sessions" on public.user_sessions;
create policy "Allow anon insert user_sessions" on public.user_sessions
  as permissive for insert to anon with check (true);
drop policy if exists "Allow anon select user_sessions" on public.user_sessions;
create policy "Allow anon select user_sessions" on public.user_sessions
  as permissive for select to anon using (true);
drop policy if exists "Allow anon update user_sessions" on public.user_sessions;
create policy "Allow anon update user_sessions" on public.user_sessions
  as permissive for update to anon using (true) with check (true);

drop policy if exists "Allow anon insert feedback" on public.feedback;
create policy "Allow anon insert feedback" on public.feedback
  as permissive for insert to anon with check (true);
drop policy if exists "Allow anon select feedback" on public.feedback;
create policy "Allow anon select feedback" on public.feedback
  as permissive for select to anon using (true);

drop policy if exists "Allow anon insert analysis_runs" on public.analysis_runs;
create policy "Allow anon insert analysis_runs" on public.analysis_runs
  as permissive for insert to anon with check (true);
drop policy if exists "Allow anon select analysis_runs" on public.analysis_runs;
create policy "Allow anon select analysis_runs" on public.analysis_runs
  as permissive for select to anon using (true);
drop policy if exists "Allow anon update analysis_runs" on public.analysis_runs;
create policy "Allow anon update analysis_runs" on public.analysis_runs
  as permissive for update to anon using (true) with check (true);

drop policy if exists "ops_runs_anon_all" on public.ops_runs;
create policy "ops_runs_anon_all" on public.ops_runs
  as permissive for all to anon using (true) with check (true);
drop policy if exists "ops_runs_anon_insert" on public.ops_runs;
create policy "ops_runs_anon_insert" on public.ops_runs
  as permissive for insert to anon with check (true);
drop policy if exists "ops_runs_anon_select" on public.ops_runs;
create policy "ops_runs_anon_select" on public.ops_runs
  as permissive for select to anon using (true);
