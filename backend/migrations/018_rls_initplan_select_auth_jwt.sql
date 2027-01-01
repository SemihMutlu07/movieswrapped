-- Migration 018: fix auth_rls_initplan expression from 017.
-- Linter needs auth.jwt() wrapped alone in select, then ->> 'email'.
-- Same policies as 017 ops writes. Idempotent. No BEGIN/COMMIT.
-- Live mw_new may already have this via MCP; repo parity only.
-- Public-read policies unchanged.

-- films (ops write policies only)
drop policy if exists "ops insert films" on public.films;
create policy "ops insert films" on public.films
  for insert to authenticated
  with check (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');

drop policy if exists "ops update films" on public.films;
create policy "ops update films" on public.films
  for update to authenticated
  using (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal')
  with check (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');

drop policy if exists "ops delete films" on public.films;
create policy "ops delete films" on public.films
  for delete to authenticated
  using (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');

-- year_wrapped (ops write policies only)
drop policy if exists "ops insert year wrapped" on public.year_wrapped;
create policy "ops insert year wrapped" on public.year_wrapped
  for insert to authenticated
  with check (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');

drop policy if exists "ops update year wrapped" on public.year_wrapped;
create policy "ops update year wrapped" on public.year_wrapped
  for update to authenticated
  using (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal')
  with check (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');

drop policy if exists "ops delete year wrapped" on public.year_wrapped;
create policy "ops delete year wrapped" on public.year_wrapped
  for delete to authenticated
  using (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');

-- year_requests
drop policy if exists "backend year requests all" on public.year_requests;
create policy "backend year requests all" on public.year_requests
  for all to authenticated
  using (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal')
  with check (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');

-- ops_tasks
drop policy if exists "backend tasks all" on public.ops_tasks;
create policy "backend tasks all" on public.ops_tasks
  for all to authenticated
  using (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal')
  with check (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');

-- ops_workers
drop policy if exists "backend ops workers select" on public.ops_workers;
create policy "backend ops workers select" on public.ops_workers
  for select to authenticated
  using (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');

drop policy if exists "backend ops workers insert" on public.ops_workers;
create policy "backend ops workers insert" on public.ops_workers
  for insert to authenticated
  with check (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');

drop policy if exists "backend ops workers update" on public.ops_workers;
create policy "backend ops workers update" on public.ops_workers
  for update to authenticated
  using (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal')
  with check (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');

-- scrape_result_cache
drop policy if exists "backend scrape cache all" on public.scrape_result_cache;
create policy "backend scrape cache all" on public.scrape_result_cache
  for all to authenticated
  using (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal')
  with check (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');
