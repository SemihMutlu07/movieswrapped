-- Migration 014: where a waitlist signup came from.
-- Do NOT run this until Semih approves it. This file is the change; it is not applied.
-- Run in: Supabase Dashboard (mw_new) → SQL Editor, before deploying the backend
-- that writes these columns. Until then the API retries the insert without them,
-- so signups still save.
--
-- referrer is the host only (google.com), never the query string and never an IP.
-- country is an ISO code from Netlify's edge geo cookie or a proxy header.
-- heard_from is the optional "how did you hear about us?" answer.

alter table year_requests
  add column if not exists referrer text,
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists landing_path text,
  add column if not exists browser_language text,
  add column if not exists country text,
  add column if not exists heard_from text,
  add column if not exists heard_from_detail text;

alter table year_requests drop constraint if exists year_requests_country_check;
alter table year_requests add constraint year_requests_country_check
  check (country is null or country ~ '^[A-Z]{2}$');

alter table year_requests drop constraint if exists year_requests_heard_from_check;
alter table year_requests add constraint year_requests_heard_from_check
  check (
    heard_from is null
    or heard_from in (
      'google', 'chatgpt', 'x', 'instagram', 'tiktok', 'letterboxd', 'friend', 'other'
    )
  );

alter table year_requests drop constraint if exists year_requests_attribution_len_check;
alter table year_requests add constraint year_requests_attribution_len_check
  check (
    (referrer is null or char_length(referrer) <= 253)
    and (utm_source is null or char_length(utm_source) <= 40)
    and (utm_medium is null or char_length(utm_medium) <= 40)
    and (utm_campaign is null or char_length(utm_campaign) <= 40)
    and (landing_path is null or char_length(landing_path) <= 80)
    and (browser_language is null or char_length(browser_language) <= 35)
    and (heard_from_detail is null or char_length(heard_from_detail) <= 80)
  );
