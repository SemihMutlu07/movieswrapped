-- Migration 019: year_wrapped is no longer readable with the public (anon) key.
-- Issue #240.
--
-- 014 gave anon and authenticated `select using (true)` on year_wrapped. The anon
-- key ships in the frontend bundle, so anyone could pull every row through
-- PostgREST: the full 2026 diary of each signup (payload.entries) and, with it,
-- the list of who signed up. Every reader in the app (the /u wrap route, the
-- batch, the wrap sender, compute_film_twins) already goes through the backend
-- with the ops login, so the public policy is not needed.
--
-- films stays public: it is the shared film catalog (title, poster, credits),
-- not anyone's diary.
--
-- 018 (#225) is reserved for the RLS initplan rewrite; this file does not touch
-- the write policies, so the two can apply in either order.

drop policy if exists "public read year wrapped" on public.year_wrapped;

drop policy if exists "ops read year wrapped" on public.year_wrapped;
create policy "ops read year wrapped" on public.year_wrapped
  for select to authenticated
  using (((select auth.jwt()) ->> 'email') = 'ops@movieswrapped.internal');
