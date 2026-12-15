-- Migration 016: latest attempt beside the stored year wrap.
-- Do NOT run this until it is reviewed. This file is the change; it is not applied.
-- Run in: Supabase Dashboard (mw_new) → SQL Editor, before a batch or import
-- that writes year_wrapped. 014 is already applied (films + year_wrapped, 0 rows).
-- 015 is year_requests attribution. This file is the next number.
--
-- status is the latest attempt: ok, failed, private, empty, needs_rescrape.
-- The 014 values stay allowed so a row written before this still validates.
-- last_error is the latest failure text. It is not the payload.
-- A failed attempt must leave a good payload in place; the batch does that
-- before the upsert, because PostgREST writes every column it is sent.

alter table year_wrapped
  add column if not exists last_error text;

alter table year_wrapped drop constraint if exists year_wrapped_status_check;
alter table year_wrapped add constraint year_wrapped_status_check
  check (status in (
    'ok', 'failed', 'private', 'empty', 'needs_rescrape',
    'empty_year', 'tiny', 'private_or_missing', 'no_ratings',
    'no_reviews', 'diary_not_used', 'scrape_blocked', 'partial'
  ));
