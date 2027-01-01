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
4. **Redeploy the Edge Functions** the migration touches, keeping each function's JWT setting.
   `supabase/config.toml` is the source of truth for it (`verify_jwt` per function) and now exists
   in the repo; without it `supabase functions deploy` uses the CLI default of `true`. A function
   redeployed with the wrong setting either rejects the scheduler or accepts the public.
   `scripts/ci/edgeVerifyJwt.spec.ts` fails when a function has no setting there.
5. **Close what waited.** Issues marked "Part of #N — apply the migration" are only done once
   steps 1-4 pass; close them and say which migration was applied.

## Draw-night pipeline

- `scripts/ci/checkDrawFreshness.cjs` (07:00 UTC): fails when no new draw arrived.
- `scripts/ci/checkPipelineHealth.cjs` (08:10 UTC): fails when the latest draw has no matches,
  no notification run, or an analytics cache older than the close. Both run in GitHub Actions,
  so a failure is an email from GitHub.
- `pipeline_health` (migration 019) keeps the server-side record:
  `select checked_at, check_name, status, detail from pipeline_health order by checked_at desc limit 20;`
- If the health check fails, the order to look at things: `fetchDrawResults` logs (did the draw
  arrive?), `computeMatches` (were matches computed?), `sendNotifications` (did the invoke land?),
  `precomputeAnalytics` (did the cache recompute?). The daily `lotto-precompute-analytics-daily`
  and `lotto-pipeline-health` jobs are the backstops.
