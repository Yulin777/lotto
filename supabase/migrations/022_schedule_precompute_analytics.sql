-- Give precomputeAnalytics its own schedule.
--
-- Until now the stats cache was only refreshed from inside fetchDrawResults, right
-- after new draws were inserted. A failed or skipped run left analytics_cache on the
-- previous week's numbers with nothing to notice it, and there was no way to backfill
-- after a change to analyticsCompute.
--
-- A daily run self-heals within a day, whatever happened on draw night. 03:17 UTC is
-- 05:17 or 06:17 in Israel, after the Tue/Sat draw night window in migration 010 and
-- before the morning, so the cache is fresh when people look at Analytics.
-- The scheduler authenticates with the same Vault secret as the draw sync; the
-- function accepts it through lotto_check_fetch_secret.

do $$
declare
  cmd text := $cmd$
    select net.http_post(
      url := 'https://mkzrxovaigxuhtuuwros.supabase.co/functions/v1/precomputeAnalytics',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'lotto_fetch_draw_results')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $cmd$;
begin
  -- Without the secret the Authorization header is NULL, every run 401s, and
  -- pg_cron's net.http_post is fire-and-forget: nothing would surface it. Fail
  -- at apply time instead (#100 review).
  if not exists (
    select 1 from vault.decrypted_secrets where name = 'lotto_fetch_draw_results'
  ) then
    raise exception 'vault secret lotto_fetch_draw_results is missing; the analytics schedule would 401 every day';
  end if;

  perform cron.schedule('lotto-precompute-analytics-daily', '17 3 * * *', cmd);
end $$;
