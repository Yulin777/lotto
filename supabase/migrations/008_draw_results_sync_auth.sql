-- Draw-results sync scheduling support.
--
-- Why: results stopped at draw 3996 because nothing ever invoked the
-- fetchDrawResults Edge Function (pg_cron was not installed, no schedule existed),
-- and Pais drops connections from Supabase's network, so the function cannot
-- download Pais pages itself. Pais also serves a server-error page for
-- showMoreResults.aspx.
--
-- Setup applied on project mkzrxovaigxuhtuuwros:
--   * pg_cron and pg_net enabled (kept for future use).
--   * Vault secret 'lotto_fetch_draw_results' (random) used as the scheduler
--     credential, since Edge Function secrets cannot be read from SQL.
--   * scripts/relayPaisResults.py runs every 30 minutes from a machine that can
--     reach Pais (cron on the agent box) and posts the Pais archive HTML to
--     fetchDrawResults, which parses it and inserts missing draws.

create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.lotto_check_fetch_secret(candidate text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select length(candidate) >= 32 and exists (
    select 1 from vault.decrypted_secrets
    where name = 'lotto_fetch_draw_results' and decrypted_secret = candidate
  );
$$;

revoke all on function public.lotto_check_fetch_secret(text) from public, anon, authenticated;
grant execute on function public.lotto_check_fetch_secret(text) to service_role;
