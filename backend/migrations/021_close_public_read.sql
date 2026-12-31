-- Migration 021: close public (anon) read on user_sessions, feedback,
-- analysis_runs and ops_runs, leaving only the insert grants and the 020 RPCs.
-- Apply only after the frontend that calls the 020 RPCs is live.
--
-- Idempotent. No top-level BEGIN/COMMIT.
-- Rollback: backend/migrations/rollback_021_public_read.sql.

alter table public.user_sessions enable row level security;
alter table public.feedback enable row level security;
alter table public.analysis_runs enable row level security;
alter table public.ops_runs enable row level security;

do $$
declare p record;
begin
  for p in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in ('user_sessions', 'feedback', 'analysis_runs', 'ops_runs')
      and (roles && array['anon', 'public']::name[])
  loop
    execute format('drop policy if exists %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

revoke all on public.user_sessions from anon, public;
revoke all on public.feedback from anon, public;
revoke all on public.analysis_runs from anon, public;
revoke all on public.ops_runs from anon, public;

grant insert on public.user_sessions to anon;
grant insert on public.feedback to anon;
grant insert on public.analysis_runs to anon;

drop policy if exists "anon insert user sessions" on public.user_sessions;
create policy "anon insert user sessions" on public.user_sessions
  for insert to anon with check (true);

drop policy if exists "anon insert feedback" on public.feedback;
create policy "anon insert feedback" on public.feedback
  for insert to anon with check (true);

drop policy if exists "anon insert analysis runs" on public.analysis_runs;
create policy "anon insert analysis runs" on public.analysis_runs
  for insert to anon with check (true);

drop policy if exists "backend ops select" on public.ops_runs;
create policy "backend ops select" on public.ops_runs for select to authenticated
  using (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');
drop policy if exists "backend ops insert" on public.ops_runs;
create policy "backend ops insert" on public.ops_runs for insert to authenticated
  with check (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');
drop policy if exists "backend ops delete" on public.ops_runs;
create policy "backend ops delete" on public.ops_runs for delete to authenticated
  using (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');
