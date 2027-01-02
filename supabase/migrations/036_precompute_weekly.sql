-- Refresh the stats cache weekly, not daily (#319 report, item 4).
--
-- 022 gave precomputeAnalytics its own daily run because the cache was only ever
-- refreshed from inside fetchDrawResults, so a failed recompute left Analytics on the
-- previous week's numbers with nothing to notice it. That reason has narrowed since:
-- fetchDrawResults recomputes on every run (the hourly sync at :07 and every draw-night
-- sync), and a failed recompute there is reported as a failed run rather than a 200, so
-- the hourly job is itself the repair path. What the standalone job still covers is the
-- narrow case where every inline recompute fails for a whole day, and the backfill after
-- a change to analyticsCompute.
--
-- Weekly keeps both of those. The cost is latency in that narrow case: automatic repair
-- now takes up to seven days instead of one, and while the inline recomputes keep failing
-- the analytics_fresh step of lotto_check_pipeline stays red for those days rather than
-- clearing on the next night. That alarm is the same-day signal that a person acts on
-- today, by running the function by hand, so what changes is how long the automatic
-- repair takes, not whether the problem is visible.
--
-- The job name follows the cadence; the old name is unscheduled so the daily wake stops.
select cron.schedule('lotto-precompute-analytics-weekly', '17 3 * * 0', $$
  select net.http_post(
    url := 'https://mkzrxovaigxuhtuuwros.supabase.co/functions/v1/precomputeAnalytics',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'lotto_fetch_draw_results')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$$);

-- Unscheduled by id, not by name, so this needs no exception handler to be idempotent:
-- a job that was never created matches no row.
select cron.unschedule(j.jobid)
from cron.job j
where j.jobname = 'lotto-precompute-analytics-daily';
