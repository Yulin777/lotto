-- Snapshot pg_net failures hourly instead of every half hour (#319 report, item 2).
--
-- 027 takes a snapshot every thirty minutes and counts the responses created in the
-- previous thirty minutes. The two numbers have to match: a cadence longer than the
-- window leaves part of every period unobserved, and the pipeline checks would read a
-- history with holes in it. So the window moves with the cadence — one contiguous hour
-- per row instead of two half-hour rows.
--
-- What the checks read does not change. `lotto_http_failures_report` sums the `value`
-- of the rows inside the draw-night window and after it, so fewer, wider rows describe
-- the same period, and `lotto_check_pipeline`'s no-snapshot fallback is untouched. The
-- one cost is attribution: a failure is pinned to an hour rather than a half hour, which
-- is still finer than the 05:30 UTC check that reads it.
--
-- Hourly is also well inside pg_net's six-hour response retention, which is the whole
-- reason this snapshot exists (#99).

create or replace function public.lotto_snapshot_http_failures()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  failures integer;
  responses integer;
begin
  if to_regclass('net._http_response') is null then
    insert into pipeline_health (check_name, status, detail)
    values ('http_sends_window', 'ok', 'pg_net responses are not readable (extension missing)');
    return;
  end if;

  select count(*)::integer into responses
  from net._http_response
  where created >= now() - interval '1 hour';

  select count(*)::integer into failures
  from net._http_response
  where created >= now() - interval '1 hour'
    and (
      status_code is null
      or status_code < 200
      or status_code >= 300
      or timed_out
      or error_msg is not null
    );

  insert into pipeline_health (check_name, status, value, detail)
  values (
    'http_sends_window',
    case when failures = 0 then 'ok' else 'fail' end,
    failures,
    format('%s of %s pg_net responses failed in the last hour', failures, responses)
  );
end;
$$;

revoke execute on function public.lotto_snapshot_http_failures() from public, anon, authenticated;

-- 47 past the hour: clear of the sync at :07/:37, the notification retry at :17 and
-- the retention jobs in the small hours. A job is keyed on its name, so this replaces
-- the half-hourly schedule rather than running beside it.
select cron.schedule('lotto-http-failure-snapshot', '47 * * * *', $$select public.lotto_snapshot_http_failures()$$);
