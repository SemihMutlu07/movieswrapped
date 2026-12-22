-- Rollback for migration 021. Restores the previous public read/insert access.
-- Does not drop the 020 RPCs (use rollback_020_public_access.sql for those).
drop policy if exists "anon insert user sessions" on public.user_sessions;
drop policy if exists "anon insert feedback" on public.feedback;
drop policy if exists "anon insert analysis runs" on public.analysis_runs;

grant all on public.user_sessions to anon, public;
grant all on public.feedback to anon, public;
grant all on public.analysis_runs to anon, public;
grant all on public.ops_runs to anon, public;

drop policy if exists "public read user sessions" on public.user_sessions;
create policy "public read user sessions" on public.user_sessions for all to anon, authenticated using (true) with check (true);
drop policy if exists "public read feedback" on public.feedback;
create policy "public read feedback" on public.feedback for all to anon, authenticated using (true) with check (true);
drop policy if exists "public read analysis runs" on public.analysis_runs;
create policy "public read analysis runs" on public.analysis_runs for all to anon, authenticated using (true) with check (true);
drop policy if exists "public read ops runs" on public.ops_runs;
create policy "public read ops runs" on public.ops_runs for all to anon, authenticated using (true) with check (true);
