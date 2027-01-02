# Backend rundown

What runs where, who calls it, and the things that bite. Read this before changing anything
that runs unattended; `docs/runbook.md` covers the operational steps.

## The stack in one paragraph

An Expo / React Native app (it also exports to the web) on top of one Supabase project,
`mkzrxovaigxuhtuuwros`. Seven Edge Functions do the server work. `pg_cron` inside Postgres
schedules the ones that must run unattended, `pg_net` makes those HTTP calls, and Supabase
Vault holds the one shared scheduler secret, because `pg_cron` cannot read Edge Function
secrets. GitHub Actions runs the pull-request checks and the two daily pipeline monitors.
There is no separate server, no queue and no worker fleet.

## Edge Functions

`verify_jwt` is the gateway setting: with it on, Supabase rejects any request whose bearer is
not a Supabase JWT before the function runs. The five functions called by `pg_cron`, the relay
script or a manual run authenticate with a random secret, which is not a JWT, so they must have
it off. The values are recorded per function in `supabase/config.toml`, and
`scripts/ci/edgeVerifyJwt.spec.ts` fails when a function is added without one.

| Function | What it does | Called by | Credential |
|---|---|---|---|
| `fetchDrawResults` | Fetches the results and the next jackpot, inserts new draws | `pg_cron` (three schedules), `scripts/relayPaisResults.py` | Vault secret, `CRON_SECRET`, or the relay's local `.secret` |
| `computeMatches` | Computes every user's sets against a draw, batch by batch, from the `match_jobs` queue | `fetchDrawResults`, `lotto-match-jobs-resume` | Service role key, `CRON_SECRET`, Vault secret |
| `sendNotifications` | Sends the results push for a draw, claiming the draw first so a replay cannot notify twice | `computeMatches`, the retry cron | Service role key, Vault secret |
| `precomputeAnalytics` | Rebuilds `analytics_cache` | `pg_cron` (weekly) | Service role key, `CRON_SECRET`, Vault secret |
| `seedHistoricalDraws` | Manual backfill, not scheduled | a person with `curl` | `CRON_SECRET` |
| `deleteAccount` | Deletes the signed-in user's account | the app | the user's own JWT, re-verified with `auth.getUser` |
| `validateIap` | Validates an App Store or Play receipt | the app | the user's own JWT, re-verified with `auth.getUser` |

The last two are the only ones with `verify_jwt = true`.

The Vault secret is `lotto_fetch_draw_results`. It is random, and only the SQL function
`lotto_check_fetch_secret(candidate)` can read it (granted to `service_role`). Rotating it means
updating that Vault row; every function that accepts it keeps working, because they all compare
against the row rather than a copy.

## Scheduled jobs

All times UTC. `pg_cron` runs in UTC, Israel is UTC+2 in winter and UTC+3 in summer, so the
draw-night windows are widened to cover both.

| Job | Schedule | Runs |
|---|---|---|
| `lotto-sync-hourly` | `7 * * * *` | `fetchDrawResults` |
| `lotto-sync-draw-night` | `37 19-23 * * 2,6` | `fetchDrawResults` |
| `lotto-sync-draw-night-late` | `7,37 0-1 * * 3,0` | `fetchDrawResults` |
| `lotto-notification-retry` | `17 * * * *` | `sendNotifications`, only for a run that started over 15 minutes ago and never finished; hourly because a late-published draw picked up by `lotto-sync-hourly` can start a run at any hour |
| `lotto-notification-retry-draw-night` | `7,37 19-23 * * 2,6` | the same, every 30 minutes through a draw night |
| `lotto-notification-retry-draw-night-late` | `7,37 0-1 * * 3,0` | the same, through the small hours after one |
| `lotto-match-jobs-resume` | `23 * * * *` | `computeMatches`, for the newest three draws that still have open batches; hourly because a late-published draw picked up by `lotto-sync-hourly` can leave work at any hour |
| `lotto-match-jobs-resume-draw-night` | `4,19,34,49 19-23 * * 2,6` | the same, every 15 minutes through a draw night |
| `lotto-match-jobs-resume-draw-night-late` | `4,19,34,49 0-1 * * 3,0` | the same, through the small hours after one |
| `lotto-precompute-analytics-weekly` | `17 3 * * 0` | `precomputeAnalytics`, the backstop for a cache every `fetchDrawResults` run already recomputes; a stale cache is still reported same-day by the `analytics_fresh` check |
| `lotto-maintenance-nightly` | `30 5 * * *` | one run, three steps: `lotto_delete_old_matches()`, `lotto_delete_stale_anonymous_users()`, then `lotto_check_pipeline()`. Each step has its own exception block so a failure in one does not hide the others, and the run then fails as a whole so `cron.job_run_details` records it |
| `lotto-http-failure-snapshot` | `47 * * * *` | `lotto_snapshot_http_failures()`, counting the responses of the last hour so each row covers a contiguous period |
| `lotto-observability-prune` | `53 4 * * 0` | `lotto_prune_observability()`: `cron.job_run_details` older than 7 days, `net._http_response` older than 1 day, logged to `lotto_maintenance_log` |

### Draw provenance and corrections

A draw row carries the feed that supplied it (`source`), when that feed was read
(`fetched_at`) and a hash of the raw payload (`raw_hash`). Every feed that reports a draw is
also recorded in `draw_sources`, so a second feed can agree with what is stored or disagree
with it (#50). One feed disagreeing is logged and sent to Sentry and changes nothing;
two feeds agreeing on different values corrects the draw through
`lotto_apply_draw_correction`, which replaces the values, deletes the matches computed from
the old numbers and the match-job plan, and leaves a row in `draw_corrections`. To see what
has been corrected: `select * from draw_corrections order by corrected_at desc;`.

### Draw night, in order

A draw closes on Tuesday or Saturday evening Israel time, inside the 19:00-23:59 UTC window.
`fetchDrawResults` inserts the draw, writes the draw's batch plan into `match_jobs` itself, and then calls `computeMatches` as an accelerator (#231): the plan is the durable record, so a lost invoke is resumed rather than stranding the draw. `computeMatches` computes what it can in one invocation and calls `sendNotifications` once every batch is done (migration 029, #54). Anything left open is resumed by `lotto-match-jobs-resume`: every fifteen minutes through a draw night and hourly otherwise (migration 038).
The early hours of the following day are covered by the late job, and `lotto-sync-hourly` is the
catch-up for anything that was missed. If a notification run dies part way, the ten-minute retry
picks it up. `precomputeAnalytics` refreshes the analytics cache on its own weekly schedule: every
`fetchDrawResults` run already recomputes it, so this is the backstop for a run that kept failing,
and the `analytics_fresh` check reports a stale cache the same day rather than waiting for it.

## Database pieces that matter

App tables: `draws`, `next_draw`, `sets` (a user's saved numbers), `matches` (one row per set per
draw, with percentile and reveal state), `analytics_cache`, `usage_limits`, `subscriptions`,
`push_tokens`, `events`.

Internal tables the app never queries: `notification_runs` (the per-draw claim that makes
notification idempotent), `pipeline_health`, `lotto_maintenance_log`.

`pipeline_health` is the server-side record of pipeline checks. `lotto_check_pipeline()` writes
its rows at 05:30 UTC, including the `http_sends` summary, and the hourly snapshot writes the
`http_sends_window` rows that summary is built from. Two things read it: the GitHub pipeline-health
workflow, through REST RPCs, and a person with SQL when something looks wrong.

Types for all of this are generated from the migrations: `npm run gen:dbtypes`, checked in CI by
`npm run check:dbtypes`. Do not hand-edit the Tables block in `lib/database.types.ts`.

## GitHub Actions

On pull requests to `main`:

- `ci.yml`, two jobs. `checks` runs, in this order: the test-with-every-source-change gate, the
  changelog fragment gate, typecheck, lint, the ESLint ratchet, the 300-line file-size ratchet, the
  inline-style budget, the DB types check, the audit allowlist, the accessibility labels, then jest,
  and last the `deno check` of the edge functions. `playwright` builds the web export and runs the
  browser specs, including the screenshot comparisons.
- `unresolved-comments.yml` fails a pull request that still has unresolved review threads.

On a schedule:

- `draw-freshness.yml` at 07:00 UTC: did a new draw arrive? It runs one step with only
  `SUPABASE_URL` and `SUPABASE_ANON_KEY`, so a stale draw fails the run and tells nobody: no issue,
  no token, no notification. It is a red mark in the Actions tab unless someone is watching.
- `pipeline-health.yml` at 08:10 UTC: matches, notification run, analytics freshness, and failed
  `pg_net` sends. This one does alert: it has `issues: write`, and it opens a labelled issue, or
  comments on the open one, when a check fails.

## Nuances worth knowing on day one

- **Migrations are applied by hand.** CI never touches the live project. After a migration merges,
  someone runs `supabase db push`, then verifies the objects and the cron jobs. `docs/runbook.md`
  has the checklist.
- **`pg_net` keeps responses for about six hours.** The draw-night sends happen 19:37-01:37 UTC and
  the checks read the log at 05:30 and 08:10, so a failure at 23:07 used to be purged before anyone
  looked. That is why the hourly snapshot exists: it copies the count into `pipeline_health`
  inside the retention window.
- **`pg_cron`'s `http_post` is fire-and-forget.** The scheduled call reports success whether the
  function answered 200 or 401. Every scheduled call therefore needs its own evidence, which is what
  `pipeline_health` and the alert issue are for.
- **Deploying a function without `supabase/config.toml`** takes the CLI default `verify_jwt = true`,
  which rejects every random-secret caller. That file is the source of truth for the setting.
- **The screenshot baselines only match inside `mcr.microsoft.com/playwright:v1.66.1-noble`.**
  Regenerating them anywhere else produces diffs that mean nothing.
- **The e2e suite derives its auth storage key from the built `EXPO_PUBLIC_SUPABASE_URL`**, so CI
  passes that env to the Playwright step.
- **Behavioural SQL specs each get their own database** (`isolatedDatabase`), because jest runs
  suites in parallel; the connecting role needs `CREATEDB`. CI's Postgres is the role `postgres`.
- **Merges are squash merges**, and `main` is expected to be green on both jobs.
- **Two GitHub-side traps.** A private repo on the Free plan with no payment method refuses to start
  any job, so a red run can be billing rather than code. And a push needs a credential: the agent's
  is a fine-grained token kept in the vault.
