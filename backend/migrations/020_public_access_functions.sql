-- Migration 020: add the narrow RPCs the public site needs before the public
-- table access is closed (021). Additive only: no grants or policies change
-- here, so the old site and the new site both work after this migration.
--
-- Idempotent. No top-level BEGIN/COMMIT (runner wraps each file).
-- Rollback: backend/migrations/rollback_020_public_access.sql (RPC part).

create or replace function public.upsert_user_session(
  p_session_id text,
  p_username text,
  p_consent text,
  p_film_count integer default null,
  p_favorite_genre text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_session_id is null or p_session_id = '' or char_length(p_session_id) > 100 then
    raise exception 'invalid session id';
  end if;
  if p_username is null or p_username = '' or char_length(p_username) > 100 then
    raise exception 'invalid username';
  end if;
  if p_consent not in ('accept', 'decline') then
    raise exception 'invalid consent';
  end if;
  if p_favorite_genre is not null and char_length(p_favorite_genre) > 100 then
    raise exception 'invalid favorite genre';
  end if;
  if p_film_count is not null and (p_film_count < 0 or p_film_count > 1000000) then
    raise exception 'invalid film count';
  end if;
  insert into public.user_sessions (session_id, username, consent, film_count, favorite_genre)
  values (p_session_id, p_username, p_consent, p_film_count, p_favorite_genre)
  on conflict (session_id) do update
    set username = excluded.username,
        consent = excluded.consent,
        film_count = coalesce(excluded.film_count, public.user_sessions.film_count),
        favorite_genre = coalesce(excluded.favorite_genre, public.user_sessions.favorite_genre);
end $$;

create or replace function public.finish_analysis_run(
  p_id text,
  p_ok boolean default null,
  p_error_message text default null,
  p_error_code text default null,
  p_task_id uuid default null,
  p_summary jsonb default null,
  p_finished_at timestamptz default null,
  p_total_films integer default null,
  p_sinefil_meter integer default null,
  p_cinematic_persona text default null,
  p_average_rating double precision default null,
  p_total_countries integer default null,
  p_analysis_version text default null,
  p_session_id text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_id is null or p_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'invalid run id';
  end if;
  if p_session_id is null or p_session_id = '' or char_length(p_session_id) > 100 then
    raise exception 'invalid session id';
  end if;
  if p_summary is not null and pg_column_size(p_summary) > 200000 then
    raise exception 'summary too large';
  end if;
  update public.analysis_runs
     set ok = p_ok,
         error_message = p_error_message,
         error_code = p_error_code,
         task_id = coalesce(p_task_id, task_id),
         summary = p_summary,
         finished_at = coalesce(p_finished_at, finished_at),
         total_films = p_total_films,
         sinefil_meter = p_sinefil_meter,
         cinematic_persona = p_cinematic_persona,
         average_rating = p_average_rating,
         total_countries = p_total_countries,
         analysis_version = coalesce(p_analysis_version, analysis_version)
   where id = p_id::uuid
     and session_id = p_session_id;
end $$;

create or replace function public.sinefil_percentile(p_score integer)
returns integer
language sql
security definer
set search_path = public
as $$
  with stats as (
    select count(*)::float8 as total,
           count(*) filter (where sinefil_meter < p_score)::float8 as below
    from public.analysis_runs
    where sinefil_meter is not null
  )
  select case
    when p_score is null or p_score < 0 or p_score > 100 then null
    when total < 10 then null
    else round((below / total) * 100)::integer
  end
  from stats;
$$;

revoke all on function public.upsert_user_session(text, text, text, integer, text) from public, anon, authenticated;
revoke all on function public.finish_analysis_run(text, boolean, text, text, uuid, jsonb, timestamptz, integer, integer, text, double precision, integer, text, text) from public, anon, authenticated;
revoke all on function public.sinefil_percentile(integer) from public, anon, authenticated;
grant execute on function public.upsert_user_session(text, text, text, integer, text) to anon, authenticated;
grant execute on function public.finish_analysis_run(text, boolean, text, text, uuid, jsonb, timestamptz, integer, integer, text, double precision, integer, text, text) to anon, authenticated;
grant execute on function public.sinefil_percentile(integer) to anon, authenticated;
