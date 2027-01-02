-- Fewer disk wakes for the match-job resume (#319 report: the highest-frequency job).
--
-- 029 scheduled this every five minutes around the clock: 2,016 wake-ups a week, more
-- than every other job in the project added together. The job exists for one state, a
-- batch of a draw that was claimed and never reported back, or a batch that still has
-- attempts left. That state can only exist after a draw has been inserted and a compute
-- run has started, so it cannot be common.
--
-- Two things are kept, deliberately:
--
-- * The predicate and the request are unchanged from 029, character for character: the
--   open batches whose attempts are not spent, a running batch abandoned past
--   lotto_match_job_claim_timeout(), the newest three draws, and the same POST to
--   computeMatches authenticated with the Vault secret. This migration changes when the
--   job runs, not what it does.
-- * An out-of-window cadence, hourly. A draw can arrive outside the draw window:
--   lotto-sync-hourly (010:27) runs every hour, inserts a late-published draw, and
--   fetchDrawResults writes that draw's batch plan before it calls computeMatches. If that
--   call is lost at 02:40, the hourly resume is the only thing that finishes the draw, and
--   dropping it would leave the draw's matches open until the next draw night.
--
-- The cadence now follows the claim timeout rather than being as fast as possible. A
-- resume cannot re-claim a batch until lotto_match_job_claim_timeout() has passed, ten
-- minutes, so ticks closer together than that mostly find nothing they are allowed to
-- touch. Fifteen minutes through the draw window (Tuesday and Saturday 19:00-23:59 UTC
-- plus the small hours after, mirroring lotto-sync-draw-night in 010) resumes a killed
-- chain, and with it the draw's notification, within about fifteen minutes of the claim
-- going stale; hourly the rest of the time keeps a late-published draw finishing within
-- the hour. The result is 224 wakes a week instead of 2,016, 89% fewer.
--
-- The command text below is 029's, carried over verbatim, comments included, so a diff of
-- the two files shows only the schedules. The comment inside it about five minutes per
-- draw refers to the cadence this migration replaces.
do $$
declare
  cmd text := $cmd$
    with stale as (
      -- Three draws per tick, not one: a catch-up that backfilled several draws would
      -- otherwise take five minutes per draw to finish.
      select distinct j.draw_number
      from public.match_jobs j
      where j.status in ('pending', 'running')
        and j.attempts < public.lotto_match_job_max_attempts()
        and (j.status = 'pending' or j.claimed_at < now() - public.lotto_match_job_claim_timeout())
      order by j.draw_number desc
      limit 3
    )
    select net.http_post(
      url := 'https://mkzrxovaigxuhtuuwros.supabase.co/functions/v1/computeMatches',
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
  -- Without the secret the header is NULL, every resume 401s, and pg_cron's http_post is
  -- fire-and-forget, so nothing would surface it.
  if not exists (
    select 1 from vault.decrypted_secrets where name = 'lotto_fetch_draw_results'
  ) then
    raise exception 'vault secret lotto_fetch_draw_results is missing; the match-job resume would 401 on every run';
  end if;

  -- The out-of-window cadence reuses the job name 029 scheduled, so pg_cron replaces the
  -- five-minute schedule instead of leaving it running beside the new ones: a job is keyed
  -- on its name, and an orphaned copy would keep waking the disk.
  perform cron.schedule('lotto-match-jobs-resume', '23 * * * *', cmd);

  -- Draw nights, every fifteen minutes. The claim timeout is ten minutes, so this is the
  -- shortest cadence that is not wasted work, and a batch that died is picked up inside
  -- the window instead of after it.
  perform cron.schedule('lotto-match-jobs-resume-draw-night', '4,19,34,49 19-23 * * 2,6', cmd);
  perform cron.schedule('lotto-match-jobs-resume-draw-night-late', '4,19,34,49 0-1 * * 3,0', cmd);
end $$;
