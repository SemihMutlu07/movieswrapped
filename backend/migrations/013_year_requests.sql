-- Migration 013: waitlist for the 2026 year wrap (MoviesWrapped drop on Dec 31)
-- One row per person who asked for their wrap: Letterboxd username, email, consent.
-- Only the backend ops user can read or write it, so the email list is never public.
-- Run in: Supabase Dashboard (mw_new) → SQL Editor

create table if not exists year_requests (
  id            bigint generated always as identity primary key,
  username      text not null check (username ~ '^[a-z0-9_]{1,30}$'),
  email         text not null check (char_length(email) <= 254),
  consent_at    timestamptz not null,
  source        text not null default 'direct',
  locale        text not null default 'en',
  teaser_count  integer,
  teaser_capped boolean not null default false,
  status        text not null default 'waiting'
                check (status in ('waiting', 'fetched', 'sent', 'failed', 'removed')),
  created_at    timestamptz not null default now(),
  unique (username, email)
);

create index if not exists idx_year_requests_status on year_requests (status);

alter table year_requests enable row level security;

create policy "backend year requests all" on year_requests for all to authenticated
  using ((auth.jwt() ->> 'email') = 'ops@movieswrapped.internal')
  with check ((auth.jwt() ->> 'email') = 'ops@movieswrapped.internal');
