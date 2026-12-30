# supabase/functions

- `fetchDrawResults`: sync. Primary source Lotto Yashir (`syncFromLottoYashir`), scheduled by pg_cron (hourly, plus draw nights). If the request body has `html`, it parses Pais relay HTML (dormant fallback; Pais blocks Supabase and GitHub networks). Stores EXTRA, draw time, `max_number`, and `next_draw` (jackpot, sales close).
- `precomputeAnalytics`: recomputes `analytics_cache` for all ranges from draws with `max_number = 37`.
- `computeMatches`: matches saved sets against draws, then calls `sendNotifications`.
- `seedHistoricalDraws`: seeds draws >= 2254 from Pais.
- `sendNotifications`: draw-results push ("Tonight's results are in") to users with saved sets. Win wording ("Your set matched N") removed 2026-12-30 (Ivan). No "tap to reveal"; older backfilled draws send no push; a failed set-owner lookup returns 500.
- `sendNotifications`: draw-results push. Reads push tokens, matches and set owners in pages of 1,000, because the database API returns at most 1,000 rows per request (#53, 2026-12-30).
- `validateIap`, `deleteAccount`.
- `_shared/`: admin client, precompute runner.

Checks: `npm run check:edge` (deno check each function). Imports use `.ts` extensions.
Limits: Lotto Yashir does not publish `total_prizes`, so new inserts store null. The box relay stays as an hourly backup.
Errors: responses carry generic reasons only (`Database error`, `Unexpected error`, `Source fetch failed`, ...); details go to `console.error` logs (#44, 2026-12-30). Guarded by `scripts/ci/edgeGenericErrors.spec.ts`.
