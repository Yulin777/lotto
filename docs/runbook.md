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
  no notification run, an analytics cache that is missing or older than the close, or a failed
  pg_net send **during the draw-night window** (migration 027).
- **Why the snapshots exist.** pg_net keeps responses for six hours (`pg_net.ttl`) and the
  draw-night sends happen between about 19:37 and 01:37 UTC, so by 05:30 UTC the live
  `net._http_response` table has forgotten the night that mattered. `lotto-http-failure-snapshot`
  runs every 30 minutes and writes the count into `pipeline_health`, which the project owns; both
  checks read those snapshots (`lotto_http_failures_report`). A failed send after the window is a
  warning in the log, not an issue, because the hourly sync retries it.
- **What the pg_net count does not cover:** `computeMatches` -> `sendNotifications` and
  `fetchDrawResults` -> `computeMatches` are Edge Function invokes, not pg_net sends. Their
  failures show up as the missing outcomes the same check tests for, and in the function logs.
  A lost `computeMatches` invoke no longer strands a draw: its batches stay open in
  `match_jobs` and `lotto-match-jobs-resume` posts it again, within fifteen minutes through
  a draw night and within the hour otherwise (#54). To see what is owed:
  `select * from match_jobs where status in ('pending','running','failed');`.
- A failed run also opens a GitHub issue labelled `pipeline-alert`
  (`scripts/ci/raisePipelineAlert.cjs`, the last step of the workflow). Later failures comment on
  that issue instead of opening another; close it once the cause is fixed.
- `pipeline_health` (migration 023) keeps the server-side record, including the `http_sends`
  check from migration 026:
  `select checked_at, check_name, status, detail from pipeline_health order by checked_at desc limit 20;`
- If the health check fails, the order to look at things: `fetchDrawResults` logs (did the draw
  arrive?), `computeMatches` (were matches computed?), `sendNotifications` (did the invoke land?),
  `precomputeAnalytics` (did the cache recompute?). The weekly `lotto-precompute-analytics-weekly`
  job and the `lotto_check_pipeline()` step of `lotto-maintenance-nightly` are the backstops.
