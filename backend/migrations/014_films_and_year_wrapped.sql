-- Migration 014: shared film catalog + one stored year wrap per member.
-- Run by hand in Supabase Dashboard (mw_new) → SQL Editor.
-- The batch CLI does not apply this file. Do not run it from the app or CI.
--
-- /u pages are already public JSON, so anon may read year_wrapped.
-- films is the same public catalog (poster + TMDB credits), not a private diary.
-- Writes are only the ops login (ops@movieswrapped.internal), same as year_requests.

create table if not exists films (
  slug           text primary key check (char_length(slug) between 1 and 300),
  title          text,
  year           integer,
  poster_url     text,
  poster_source  text check (poster_source is null or poster_source in ('letterboxd', 'tmdb')),
  tmdb_id        integer,
  runtime        integer,
  directors      jsonb,
  "cast"         jsonb,
  genres         jsonb,
  updated_at     timestamptz not null default now()
);

create table if not exists year_wrapped (
  username     text not null check (username ~ '^[a-z0-9_]{1,30}$'),
  year         integer not null,
  payload      jsonb,
  stats        jsonb,
  entry_count  integer not null default 0,
  status       text not null check (status in (
                 'ok', 'empty_year', 'tiny', 'private_or_missing', 'no_ratings',
                 'no_reviews', 'diary_not_used', 'scrape_blocked', 'partial'
               )),
  reason       text,
  source       text,
  generated_at timestamptz not null default now(),
  primary key (username, year)
);

create index if not exists idx_year_wrapped_status on year_wrapped (status);

alter table films enable row level security;
alter table year_wrapped enable row level security;

drop policy if exists "public read films" on films;
create policy "public read films" on films
  for select to anon, authenticated
  using (true);

drop policy if exists "ops insert films" on films;
create policy "ops insert films" on films
  for insert to authenticated
  with check ((auth.jwt() ->> 'email') = 'ops@movieswrapped.internal');

drop policy if exists "ops update films" on films;
create policy "ops update films" on films
  for update to authenticated
  using ((auth.jwt() ->> 'email') = 'ops@movieswrapped.internal')
  with check ((auth.jwt() ->> 'email') = 'ops@movieswrapped.internal');

drop policy if exists "ops delete films" on films;
create policy "ops delete films" on films
  for delete to authenticated
  using ((auth.jwt() ->> 'email') = 'ops@movieswrapped.internal');

drop policy if exists "public read year wrapped" on year_wrapped;
create policy "public read year wrapped" on year_wrapped
  for select to anon, authenticated
  using (true);

drop policy if exists "ops insert year wrapped" on year_wrapped;
create policy "ops insert year wrapped" on year_wrapped
  for insert to authenticated
  with check ((auth.jwt() ->> 'email') = 'ops@movieswrapped.internal');

drop policy if exists "ops update year wrapped" on year_wrapped;
create policy "ops update year wrapped" on year_wrapped
  for update to authenticated
  using ((auth.jwt() ->> 'email') = 'ops@movieswrapped.internal')
  with check ((auth.jwt() ->> 'email') = 'ops@movieswrapped.internal');

drop policy if exists "ops delete year wrapped" on year_wrapped;
create policy "ops delete year wrapped" on year_wrapped
  for delete to authenticated
  using ((auth.jwt() ->> 'email') = 'ops@movieswrapped.internal');
