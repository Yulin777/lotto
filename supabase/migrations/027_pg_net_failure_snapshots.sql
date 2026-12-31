-- Keep the pg_net failure history the response log cannot (#99, #199 review).
--
-- pg_net keeps responses for six hours by default (pg_net.ttl, unlogged table), and
-- the draw-night sends run between about 19:37 and 01:37 UTC. Both checks read the
-- log hours later - lotto_check_pipeline at 05:30 UTC, the GitHub check at 08:10 -
-- so a 401 at 23:07 on draw night had already been purged when they looked. The
-- count they were reading could only ever describe the morning's hourly syncs.
--
-- This migration takes a snapshot every thirty minutes, well inside the retention
-- window, and stores the count in pipeline_health, which the project owns. Both
-- checks then read the snapshots instead of the live table.

alter table pipeline_health add column if not exists value integer;

-- One row per half hour: how many sends failed in that window, and how many
-- responses were there at all, so a quiet window and a missing pg_net are
-- distinguishable.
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
  where created >= now() - interval '30 minutes';

  select count(*)::integer into failures
  from net._http_response
  where created >= now() - interval '30 minutes'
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
    format('%s of %s pg_net responses failed in the last 30 minutes', failures, responses)
  );
end;
$$;

revoke execute on function public.lotto_snapshot_http_failures() from public, anon, authenticated;

select cron.schedule('lotto-http-failure-snapshot', '*/30 * * * *', $$select public.lotto_snapshot_http_failures()$$);

-- What the checks read: the snapshots inside the draw-night window, and the ones
-- after it. Splitting the two is the difference between "the chain broke" and "a
-- morning sync hiccuped once and retried", which should not page anyone.
create or replace function public.lotto_http_failures_report(p_from timestamptz, p_to timestamptz)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  since timestamptz;
  until timestamptz;
  snapshots integer;
  in_window integer;
  after_window integer;
begin
  if p_from is null or p_to is null then
    return null;
  end if;

  -- Seven days is as far back as the record is worth keeping in this table, and the
  -- caller is anon: an unbounded range would be a free full scan.
  since := greatest(p_from, now() - interval '7 days');
  until := least(greatest(p_to, since), now());

  select count(*), coalesce(sum(value), 0)
    into snapshots, in_window
  from pipeline_health
  where check_name = 'http_sends_window'
    and checked_at >= since
    and checked_at <= until;

  select coalesce(sum(value), 0)
    into after_window
  from pipeline_health
  where check_name = 'http_sends_window'
    and checked_at > until;

  return jsonb_build_object(
    'snapshots', snapshots,
    'inWindow', in_window,
    'afterWindow', after_window
  );
end;
$$;

revoke execute on function public.lotto_http_failures_report(timestamptz, timestamptz) from public;
grant execute on function public.lotto_http_failures_report(timestamptz, timestamptz) to anon, authenticated;

-- The checker reads the snapshots, and falls back to the live count only when no
-- snapshot covers the window yet (the first day after this migration is applied).
create or replace function public.lotto_check_pipeline()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  latest record;
  closed_at timestamptz;
  window_end timestamptz;
  matches_count integer;
  analytics_at timestamptz;
  report jsonb;
  live_failures integer;
begin
  select draw_number, date into latest
  from draws
  where max_number = 37
  order by draw_number desc
  limit 1;

  if latest is null then
    insert into pipeline_health (check_name, status, detail)
    values ('draw_stored', 'fail', 'no draw stored');
    return;
  end if;

  closed_at := (latest.date::text || ' 22:45:00')::timestamp at time zone 'Asia/Jerusalem';
  window_end := closed_at + interval '3 hours';

  insert into pipeline_health (check_name, status, detail)
  values ('draw_stored', 'ok', format('latest draw %s (%s)', latest.draw_number, latest.date));

  select count(*) into matches_count from matches where draw_number = latest.draw_number;
  insert into pipeline_health (check_name, status, detail)
  values (
    'matches_computed',
    case when matches_count > 0 or now() < closed_at + interval '6 hours' then 'ok' else 'fail' end,
    format('draw %s: %s match rows', latest.draw_number, matches_count)
  );

  select max(computed_at) into analytics_at from analytics_cache;
  insert into pipeline_health (check_name, status, detail)
  values (
    'analytics_fresh',
    case
      when analytics_at is null then 'fail'
      when analytics_at < closed_at and now() > closed_at + interval '6 hours' then 'fail'
      else 'ok'
    end,
    format('analytics computed at %s, close at %s', coalesce(analytics_at::text, 'never'), closed_at)
  );

  -- Guarded: an error in here must not roll back the rows above. 023 designed this
  -- function so a bad night records 'fail' rows rather than vanishing.
  begin
    report := public.lotto_http_failures_report(closed_at, window_end);

    if report is null or (report ->> 'snapshots')::integer = 0 then
      live_failures := public.lotto_http_failures(closed_at);
      insert into pipeline_health (check_name, status, value, detail)
      values (
        'http_sends',
        case when live_failures is null or live_failures = 0 then 'ok' else 'fail' end,
        live_failures,
        case
          when live_failures is null then 'no snapshot covers the window yet, and pg_net responses are not readable'
          else format('no snapshot covers the window yet; %s failed pg_net responses still in the log', live_failures)
        end
      );
    else
      insert into pipeline_health (check_name, status, value, detail)
      values (
        'http_sends',
        case when (report ->> 'inWindow')::integer = 0 then 'ok' else 'fail' end,
        (report ->> 'inWindow')::integer,
        format(
          '%s failed pg_net responses in the draw-night window (%s snapshots); %s since',
          report ->> 'inWindow',
          report ->> 'snapshots',
          report ->> 'afterWindow'
        )
      );
    end if;
  exception when others then
    insert into pipeline_health (check_name, status, detail)
    values ('http_sends', 'fail', format('the pg_net check itself failed: %s', sqlerrm));
  end;
end;
$$;

revoke execute on function public.lotto_check_pipeline() from public, anon, authenticated;
