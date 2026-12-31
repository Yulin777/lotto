# supabase/functions

- `precomputeAnalytics`: recomputes every `analytics_cache` row from the stored draws. Scheduled daily by pg_cron (`018`); `fetchDrawResults` also runs it after a new draw and retries once.
- `fetchDrawResults`: sync. Primary source Lotto Yashir (`syncFromLottoYashir`), scheduled by pg_cron (hourly, plus draw nights). If the request body has `html`, it parses Pais relay HTML (dormant fallback; Pais blocks Supabase and GitHub networks). Stores EXTRA, draw time, `max_number`, and `next_draw` (jackpot, sales close).
- `precomputeAnalytics`: recomputes `analytics_cache` for all ranges from draws with `max_number = 37`.
- `computeMatches`: matches saved sets against draws.
- `seedHistoricalDraws`: seeds draws >= 2254 from Pais.
- `sendNotifications`, `validateIap`, `deleteAccount`.
- `_shared/`: admin client, precompute runner.

Checks: `npm run check:edge` (deno check each function). Imports use `.ts` extensions.
Limits: Lotto Yashir does not publish `total_prizes`, so new inserts store null. The box relay stays as an hourly backup.
Errors: responses carry generic reasons only (`Database error`, `Unexpected error`, `Source fetch failed`, ...); details go to `console.error` logs (#44, 2026-12-30). Guarded by `scripts/ci/edgeGenericErrors.spec.ts`.
