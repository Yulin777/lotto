# Runbook

Operational steps that are not obvious from the code. Keep this short and current.

## Applying migrations

Migrations are applied to the live project by hand (`supabase db push`, or the SQL editor), so
an issue that depends on one stays open until someone applies it. Work through this list every
time, and say in the issue which step you reached:

1. **Order.** Apply in numeric order. A migration that adds a column another one backfills must
   come first; `supabase migration list` shows what the database has.
2. **Verify the objects.** After applying, check that the tables, views and functions the
   migration creates exist and that the constraints took effect (for a `NOT VALID` constraint,
   `validate constraint` runs as its own statement).
3. **Verify the cron jobs.** `select jobname, schedule, active from cron.job;` — the job added by
   the migration should be there and active. `select * from cron.job_run_details order by
   start_time desc limit 5;` shows the last runs.
4. **Redeploy the Edge Functions** the migration touches, keeping each function's JWT setting
   (`verify_jwt` per function in `supabase/config.toml`). A function redeployed with the wrong
   setting either rejects the scheduler or accepts the public.
5. **Close what waited.** Issues marked "Part of #N — apply the migration" are only done once
   steps 1-4 pass; close them and say which migration was applied.

## Draw-night pipeline

- `scripts/ci/checkDrawFreshness.cjs` (07:00 UTC): fails when no new draw arrived.
- `scripts/ci/checkPipelineHealth.cjs` (08:10 UTC): fails when the latest draw has no matches,
  no notification run, an analytics cache older than the close, or a failed pg_net send since the
  close (`lotto_http_failures`, migration 026 - pg_net is fire-and-forget, so a 401 or timeout on
  the analytics or notification call shows up nowhere else).
- A failed run also opens a GitHub issue labelled `pipeline-alert`
  (`scripts/ci/raisePipelineAlert.cjs`, the last step of the workflow). Later failures comment on
  that issue instead of opening another; close it once the cause is fixed.
- `pipeline_health` (migration 023) keeps the server-side record, including the `http_sends`
  check from migration 026:
  `select checked_at, check_name, status, detail from pipeline_health order by checked_at desc limit 20;`
- If the health check fails, the order to look at things: `fetchDrawResults` logs (did the draw
  arrive?), `computeMatches` (were matches computed?), `sendNotifications` (did the invoke land?),
  `precomputeAnalytics` (did the cache recompute?). The daily `lotto-precompute-analytics-daily`
  and `lotto-pipeline-health` jobs are the backstops.
