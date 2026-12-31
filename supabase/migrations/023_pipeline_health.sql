-- Pipeline health rows, so a failed draw-night run is visible without opening
-- cron.job_run_details (#128).
--
-- lotto_check_pipeline() runs the same outcome checks as scripts/ci/checkPipelineHealth.cjs,
-- but on the server, and writes one row per check. It is a plain insert-select over
-- tables that always exist, so the statement itself does not fail when a check finds a
-- problem: a bad draw night produces rows with status 'fail', not a rolled-back job.
--
-- The GitHub workflow is what turns those rows (and the REST checks) into a human
-- notification; this table is the record you can query later.

create table if not exists pipeline_health (
  id bigserial primary key,
  checked_at timestamptz not null default now(),
  check_name text not null,
  status text not null check (status in ('ok', 'fail')),
  detail text
);

alter table pipeline_health enable row level security;
-- No policies: only the service role and the checker function read or write it.

create index if not exists pipeline_health_checked_at_idx on pipeline_health (checked_at desc);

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
end;
$$;

-- 05:30 UTC daily: after the draw-night window and before the 08:10 UTC REST check.
select cron.schedule('lotto-pipeline-health', '30 5 * * *', $$select public.lotto_check_pipeline()$$);

-- The GitHub check runs with the anon key, and `matches` is row-level secured per
-- user, so an anon count is always 0 and would raise a false alarm every night.
-- This definer function returns only a count for one draw, nothing about users.
create or replace function public.lotto_matches_count(p_draw_number integer)
returns bigint
language sql
security definer
stable
set search_path = public
as $$
  select count(*) from matches where draw_number = p_draw_number;
$$;

revoke execute on function public.lotto_matches_count(integer) from public;
grant execute on function public.lotto_matches_count(integer) to anon, authenticated;

-- The same problem for the notification log: `notification_runs` is service-role
-- only (018), so an anon REST read is refused outright and the check would treat
-- it as "table missing" and skip for ever - the reviewer caught that the anon key
-- can never activate this part. The definer function exposes one count for one
-- draw and nothing about users. It returns null when 018 has not been applied,
-- so a project without the log reports "unknown" rather than a false alarm.
create or replace function public.lotto_notification_runs(p_draw_number integer)
returns integer
language plpgsql
security definer
stable
set search_path = public
as $$
begin
  if to_regclass('public.notification_runs') is null then
    return null;
  end if;

  return (
    select count(*)::integer
    from notification_runs
    where draw_number = p_draw_number
      and finished_at is not null
  );
end;
$$;

revoke execute on function public.lotto_notification_runs(integer) from public;
grant execute on function public.lotto_notification_runs(integer) to anon, authenticated;

-- The checker writes rows, so no client role may call it; the cron job runs as
-- the owner, which keeps its own execute right.
revoke execute on function public.lotto_check_pipeline() from public, anon, authenticated;
