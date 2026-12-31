-- Surface failed pg_net sends (#99).
--
-- pg_cron's net.http_post is fire-and-forget: the scheduler call succeeds whether or
-- not the function it called ever answered. The responses do land in
-- net._http_response, which no client role can read, so a 401 or a timeout on the
-- analytics or notification call would stay invisible until someone noticed the
-- effect was missing.
--
-- lotto_http_failures returns one count: responses since p_since whose status is not
-- 2xx, that timed out, or that carry an error. It returns null when pg_net is not
-- installed, so a project without it reports "unknown" instead of a false alarm -
-- the same shape as lotto_notification_runs.

create or replace function public.lotto_http_failures(p_since timestamptz)
returns integer
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  since timestamptz;
begin
  if to_regclass('net._http_response') is null then
    return null;
  end if;

  -- The caller is anon (the GitHub check), so the window is clamped: pg_net keeps
  -- responses for 6 hours by default, so nothing older than that can be counted
  -- anyway, and an unbounded timestamp would let anyone force a full table scan.
  -- A null p_since counts nothing rather than everything.
  if p_since is null then
    return 0;
  end if;
  since := greatest(p_since, now() - interval '6 hours');

  return (
    select count(*)::integer
    from net._http_response
    where created >= since
      and (
        status_code is null
        or status_code < 200
        or status_code >= 300
        or timed_out
        or error_msg is not null
      )
  );
end;
$$;

revoke execute on function public.lotto_http_failures(timestamptz) from public;
grant execute on function public.lotto_http_failures(timestamptz) to anon, authenticated;

-- The daily checker gains the same check, so the row in pipeline_health and the
-- GitHub check agree. Everything else in the function is unchanged from 023.
create or replace function public.lotto_check_pipeline()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  latest record;
  closed_at timestamptz;
  matches_count integer;
  analytics_at timestamptz;
  http_failures integer;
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

  insert into pipeline_health (check_name, status, detail)
  values (
    'draw_stored',
    'ok',
    format('latest draw %s (%s)', latest.draw_number, latest.date)
  );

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

  -- A failed send in the draw-night window means the chain broke between the
  -- scheduler and the function, whatever the tables still say (#99).
  --
  -- The call is guarded: an error inside lotto_http_failures (a schema change, a
  -- renamed column) must not roll back the rows above. 023 designed this function so
  -- a bad night records 'fail' rows rather than vanishing, and an unguarded call here
  -- would undo that for every check, not just this one.
  begin
    http_failures := public.lotto_http_failures(closed_at);
    insert into pipeline_health (check_name, status, detail)
    values (
      'http_sends',
      case when http_failures is null or http_failures = 0 then 'ok' else 'fail' end,
      case
        when http_failures is null then 'pg_net responses are not readable (extension missing)'
        else format('%s failed pg_net responses since the close', http_failures)
      end
    );
  exception when others then
    insert into pipeline_health (check_name, status, detail)
    values ('http_sends', 'fail', format('the pg_net check itself failed: %s', sqlerrm));
  end;
end;
$$;

revoke execute on function public.lotto_check_pipeline() from public, anon, authenticated;
