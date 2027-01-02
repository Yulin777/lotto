-- One nightly maintenance run instead of three (#319 report, item 3).
--
-- Three jobs woke the disk on their own schedule for work that is all nightly,
-- none of it time-critical: matches retention at 01:23 UTC, stale anonymous
-- cleanup at 01:43, the pipeline check at 05:30. Merging them turns three wakes
-- into one.
--
-- The run keeps the latest of the three times. 05:30 is not arbitrary: the
-- pipeline check reads the pg_net snapshots of the draw-night window, and the
-- window's late sync runs until 01:37 UTC, so the check has to be after that.
-- Retention does not care when it runs, so it moves to 05:30 with it.
--
-- The one thing a merge could break is failure isolation: as three jobs, a failed
-- retention delete did not stop the pipeline check. So each step runs in its own
-- exception block: a failure is remembered, the next step still runs, and the run
-- then fails as a whole with the steps that failed in the message. cron.job_run_details
-- therefore records a failed job, which is the record that existed before this
-- migration and the one a person looks at.
create or replace function public.lotto_run_nightly_maintenance()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- array_append, not `failed || 'x'`: with a text[] on the left, Postgres reads the
  -- right-hand string as an array literal and fails with "malformed array literal".
  failed text[] := '{}';
  first_error text;
begin
  begin
    perform public.lotto_delete_old_matches();
  exception when others then
    failed := array_append(failed, 'matches-retention');
    first_error := coalesce(first_error, sqlerrm);
  end;

  begin
    perform public.lotto_delete_stale_anonymous_users();
  exception when others then
    failed := array_append(failed, 'stale-anonymous-cleanup');
    first_error := coalesce(first_error, sqlerrm);
  end;

  begin
    perform public.lotto_check_pipeline();
  exception when others then
    failed := array_append(failed, 'pipeline-health');
    first_error := coalesce(first_error, sqlerrm);
  end;

  -- Every step has run, so a failure in one did not hide the others. The run then
  -- fails as a whole, which is what makes the failure visible: cron.job_run_details
  -- keeps a failed job and its message, where a swallowed exception would have
  -- reported a green run whose work half-happened. The rollback that comes with it is
  -- deliberate - each step is idempotent and runs again tomorrow - and it is why a
  -- failed step is not logged to lotto_maintenance_log here: this transaction does not
  -- commit, so a row written now would vanish with it.
  if cardinality(failed) > 0 then
    raise exception 'nightly maintenance: % of 3 steps failed (%); first error: %',
      cardinality(failed), array_to_string(failed, ', '), first_error;
  end if;
end;
$$;

-- Service role only: this runs from pg_cron, nothing in the app calls it.
revoke execute on function public.lotto_run_nightly_maintenance() from public, anon, authenticated;

select cron.schedule('lotto-maintenance-nightly', '30 5 * * *', $$select public.lotto_run_nightly_maintenance()$$);

-- The three standalone jobs are removed, not left to run beside the merged one:
-- pg_cron keys a job on its name, so without this the disk keeps waking three more
-- times a night. Unscheduled by id rather than by name, so this needs no exception
-- handler to be idempotent: a job that was never created matches no row, and a
-- database where one of them is already gone is not an error.
select cron.unschedule(j.jobid)
from cron.job j
where j.jobname = any (array['lotto-matches-retention', 'lotto-stale-anonymous-cleanup', 'lotto-pipeline-health']);
