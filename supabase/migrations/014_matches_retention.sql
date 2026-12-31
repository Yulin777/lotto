-- Retention for matches (#55): delete match rows older than 1 year, daily, via pg_cron.
--
-- Why: computeMatches stores one row per saved set per draw, so matches grows with
-- sets x draws and never shrank. The 1-year window is the default proposed for this
-- card when Ivan approved the batch.
-- Match rows are derived from sets + draws, but matches.revealed is user state that
-- recomputation would not restore; only rows older than a year are affected.
-- Retention is measured on created_at (when the row was stored), which is what
-- bounds table growth.
--
-- Safety / visibility:
--   * Each run deletes at most 50,000 rows (oldest first), so one run never holds
--     locks on an unbounded delete; a backlog drains over the following days.
--   * Every successful run writes a row to public.lotto_maintenance_log with the
--     deleted count and how many old rows remain.
--   * A failed run rolls back, so it cannot leave a log row; pg_cron records the
--     failure and its error message in cron.job_run_details.
--
-- Not applied yet: apply after the PR is merged.

create table if not exists public.lotto_maintenance_log (
  id bigint generated always as identity primary key,
  job text not null,
  ran_at timestamptz not null default now(),
  status text not null check (status in ('ok', 'error')),
  deleted_count integer not null default 0,
  details jsonb not null default '{}'::jsonb
);

create index if not exists idx_lotto_maintenance_log_job_ran
  on public.lotto_maintenance_log (job, ran_at desc);

-- Private: no policies, and anon/authenticated get no table privileges.
alter table public.lotto_maintenance_log enable row level security;
revoke all on table public.lotto_maintenance_log from public, anon, authenticated;

create index if not exists idx_matches_created_at on public.matches (created_at);

create or replace function public.lotto_delete_old_matches(p_batch_limit integer default 50000)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted integer;
begin
  delete from public.matches m
  where m.id in (
    select old.id
    from public.matches old
    where old.created_at < now() - interval '1 year'
    order by old.created_at
    limit greatest(p_batch_limit, 0)
  );
  get diagnostics deleted = row_count;

  insert into public.lotto_maintenance_log (job, status, deleted_count, details)
  values (
    'lotto-matches-retention',
    'ok',
    deleted,
    jsonb_build_object(
      'batch_limit', p_batch_limit,
      'remaining_old_rows', (
        select count(*) from public.matches where created_at < now() - interval '1 year'
      )
    )
  );
  return deleted;
end;
$$;

revoke all on function public.lotto_delete_old_matches(integer) from public, anon, authenticated;

-- Daily at 01:23 UTC (03:23 Israel in winter). cron.schedule with an existing
-- job name replaces that job, so re-running the migration is safe.
select cron.schedule('lotto-matches-retention', '23 1 * * *', 'select public.lotto_delete_old_matches()');
