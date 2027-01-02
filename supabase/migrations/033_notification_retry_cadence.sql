-- Fewer disk wakes for the notification retry (#319 report, item 1).
--
-- 018 scheduled this every ten minutes around the clock: 1,008 wake-ups a week to
-- catch one state, a notification run that died mid-send. That state cannot be
-- common, and it can only exist for a draw that has been inserted.
--
-- Two things are deliberately kept:
--
-- * The predicate and the request body are unchanged from 018 (a claim left open
--   past the fifteen-minute timeout, the newest such draw, one post to
--   sendNotifications). This migration changes when the job runs, not what it does.
-- * An out-of-window cadence, hourly. A run can start outside the draw window:
--   lotto-sync-hourly (010:27) runs every hour, inserts a late-published draw and
--   calls sendNotifications, which is what writes the run row. The retry is the
--   only thing that clears a stuck run, so dropping the out-of-window schedule
--   would leave a run stuck from 01:55 until the next draw night, up to three days
--   later, and that is a change in when people get their notification.
--
-- The result is 30-minute retries through the draw window (Tuesday and Saturday
-- 19:00-23:59 UTC plus the small hours of the following day, mirroring
-- lotto-sync-draw-night in 010) and hourly the rest of the time: 196 wakes a week
-- instead of 1,008, with delivery timing within half an hour of today's inside the
-- window and within an hour of it outside.
do $$
declare
  cmd text := $cmd$
    with stale as (
      select d.draw_number
      from public.draws d
      join public.notification_runs r on r.draw_number = d.draw_number
      where d.max_number = 37
        and r.finished_at is null
        and r.started_at < now() - interval '15 minutes'
      order by d.draw_number desc
      limit 1
    )
    select net.http_post(
      url := 'https://mkzrxovaigxuhtuuwros.supabase.co/functions/v1/sendNotifications',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'lotto_fetch_draw_results')
      ),
      body := jsonb_build_object('drawNumber', stale.draw_number),
      timeout_milliseconds := 60000
    )
    from stale;
  $cmd$;
begin
  -- Without the secret the header is NULL, every retry 401s, and pg_cron's
  -- http_post is fire-and-forget, so nothing would surface it.
  if not exists (
    select 1 from vault.decrypted_secrets where name = 'lotto_fetch_draw_results'
  ) then
    raise exception 'vault secret lotto_fetch_draw_results is missing; the notification retry would 401 on every run';
  end if;

  -- The out-of-window cadence reuses the existing job name, so pg_cron replaces the
  -- ten-minute schedule instead of leaving it running beside the new ones: a job is
  -- keyed on its name, and an orphaned copy would keep waking the disk.
  perform cron.schedule('lotto-notification-retry', '17 * * * *', cmd);

  -- Draw nights, every 30 minutes: a claim that goes stale is retried within half
  -- an hour, and a healthy run is never interrupted (the predicate still needs
  -- fifteen minutes of silence).
  perform cron.schedule('lotto-notification-retry-draw-night', '7,37 19-23 * * 2,6', cmd);
  perform cron.schedule('lotto-notification-retry-draw-night-late', '7,37 0-1 * * 3,0', cmd);
end $$;
