-- Retention for matches (#55): delete match rows older than 1 year, daily, via pg_cron.
--
-- Why: computeMatches stores one row per saved set per draw, so matches grows with
-- sets x draws and never shrank. Ivan's default for this card: keep 1 year.
-- Match rows are derived data (recomputable from sets + draws), so deleting old
-- rows loses only old match history in the app.
--
-- Not applied yet: apply after the PR is merged and approved.

create index if not exists idx_matches_created_at on public.matches (created_at);

create or replace function public.lotto_delete_old_matches()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted integer;
begin
  delete from public.matches
  where created_at < now() - interval '1 year';
  get diagnostics deleted = row_count;
  return deleted;
end;
$$;

revoke all on function public.lotto_delete_old_matches() from public, anon, authenticated;

-- Daily at 01:23 UTC (03:23 Israel in winter). cron.schedule with an existing
-- job name replaces that job, so re-running the migration is safe.
select cron.schedule('lotto-matches-retention', '23 1 * * *', 'select public.lotto_delete_old_matches()');
