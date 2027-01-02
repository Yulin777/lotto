-- Keep the two unbounded observability tables small (#319 report, item 5).
--
-- Two tables grow without a ceiling and nothing ever removed a row from either:
--
-- * cron.job_run_details records every pg_cron run, forever. With the schedules in
--   010-036 that is a few hundred rows a week that will never be read again.
-- * net._http_response is pg_net's response log. The extension trims it on its own TTL
--   (six hours by default), but the TTL is a background setting nobody verifies, and the
--   table is unlogged: rows that outlive it are pure disk.
--
-- One weekly run deletes what is past its useful life and records what it removed in
-- lotto_maintenance_log, the same table the nightly maintenance run reports to.
--
-- Seven days for the cron history, because that is the window in which a failed job is
-- still worth looking at. One day for the responses, which is a floor rather than the
-- real limit: pg_net trims that table itself on a six-hour TTL, so in practice a weekly
-- run finds a day's worth of rows at most. What it is here for is the case where the
-- extension did not trim - between two runs the table can hold a week of rows.
--
-- This adds one weekly wake and removes an unbounded amount of disk from two tables the
-- project reads on every pipeline check.
create or replace function public.lotto_prune_observability()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  runs integer := 0;
  responses integer := 0;
begin
  delete from cron.job_run_details
  where end_time is not null
    and end_time < now() - interval '7 days';
  get diagnostics runs = row_count;

  if to_regclass('net._http_response') is not null then
    delete from net._http_response
    where created < now() - interval '1 day';
    get diagnostics responses = row_count;
  end if;

  insert into public.lotto_maintenance_log (job, status, deleted_count, details)
  values (
    'observability-prune',
    'ok',
    runs + responses,
    jsonb_build_object('job_run_details', runs, 'http_responses', responses)
  );
end;
$$;

-- Service role only: this runs from pg_cron, nothing in the app calls it.
revoke execute on function public.lotto_prune_observability() from public, anon, authenticated;

-- Sunday 04:53 UTC: clear of every other job's minute (:07 and :37 sync, :17 retry,
-- :47 snapshot, 05:30 maintenance), so the prune never lands on top of one.
select cron.schedule('lotto-observability-prune', '53 4 * * 0', $$select public.lotto_prune_observability()$$);
