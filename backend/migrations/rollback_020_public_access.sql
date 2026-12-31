-- Rollback for migration 020. Drops only the RPCs; no table access changes.
drop function if exists public.upsert_user_session(text, text, text, integer, text);
drop function if exists public.finish_analysis_run(text, boolean, text, text, uuid, jsonb, timestamptz, integer, integer, text, double precision, integer, text, text);
drop function if exists public.sinefil_percentile(integer);
