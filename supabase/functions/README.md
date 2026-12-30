# supabase/functions

- `fetchDrawResults`: sync. Primary source Lotto Yashir (`syncFromLottoYashir`), scheduled by pg_cron (hourly, plus draw nights). If the request body has `html`, it parses Pais relay HTML (dormant fallback; Pais blocks Supabase and GitHub networks). Stores EXTRA, draw time, `max_number`, and `next_draw` (jackpot, sales close).
- `precomputeAnalytics`: recomputes `analytics_cache` for all ranges from draws with `max_number = 37`.
- `computeMatches`: matches saved sets against draws. It ends by invoking `sendNotifications`, but only when `notify` is not false: a catch-up passes `notify:false` for the older draws it backfilled, so a user back from days offline gets one push for the newest draw rather than one per draw (#108, 2026-12-30; policy in `lib/notificationPolicy.ts`).
- `seedHistoricalDraws`: seeds draws >= 2254 from Pais.
- `sendNotifications`, `validateIap`, `deleteAccount`.
- `_shared/`: admin client, precompute runner.

Checks: `npm run check:edge` (deno check each function). Imports use `.ts` extensions.
Limits: Lotto Yashir does not publish `total_prizes`, so new inserts store null. The box relay stays as an hourly backup.
Errors: responses carry generic reasons only (`Database error`, `Unexpected error`, `Source fetch failed`, ...); details go to `console.error` logs (#44, 2026-12-30). Guarded by `scripts/ci/edgeGenericErrors.spec.ts`.
