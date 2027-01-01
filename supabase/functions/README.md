# supabase/functions

- `precomputeAnalytics`: recomputes every `analytics_cache` row from the stored draws with `max_number = 37`. Scheduled daily by pg_cron (`022`); `fetchDrawResults` also runs it after a new draw and retries once.
- `fetchDrawResults`: sync. Primary source Lotto Yashir (`syncFromLottoYashir`), scheduled by pg_cron (hourly, plus draw nights). If the request body has `html`, it parses Pais relay HTML (dormant fallback; Pais blocks Supabase and GitHub networks). Stores EXTRA, draw time, `max_number`, and `next_draw` (jackpot, sales close).
- `precomputeAnalytics`: recomputes `analytics_cache` for all ranges from draws with `max_number = 37`.
- `seedHistoricalDraws`: seeds draws >= 2254 from Pais.
- `sendNotifications`: draw-results push ("Tonight's results are in") to users with saved sets. Win wording ("Your set matched N") removed 2026-12-30 (Ivan). No "tap to reveal"; older backfilled draws send no push; a failed set-owner lookup returns 500. Reads push tokens in keyset pages of 500, because the database API returns at most 1,000 rows per request, and finds set owners with the lotto_users_with_sets RPC (migration 016) (#53, 2026-12-30).
- `ingestDrawPrizes`: per-tier prize table of a draw (#166). Write once: a draw that already has rows is never parsed or stored again. Body is `{ need: true }` (which draws still need a table, at most the newest three), `{ prizePages: [{ drawNumber, html }] }` (Pais per-draw pages, JSON-LD) or `{ apiDraws: [...] }` (the unofficial Azure API, frozen at draw 3744). Both parse paths end in `lib/paisDrawPrizes.ts` and the same `draw_prizes` rows. Called by `scripts/relayPaisResults.py`, the only caller that can reach Pais; also fills `draws.total_prizes` while it is null.
- `validateIap`, `deleteAccount`.
- `_shared/`: admin client, precompute runner.

Checks: `npm run check:edge` (deno check each function). Imports use `.ts` extensions.
Limits: Lotto Yashir does not publish `total_prizes`, so new inserts store null. The box relay stays as an hourly backup.
Inputs (#45, 2026-12-30): `computeMatches`, `sendNotifications` and `validateIap` answer 400 when the body is not a JSON object; `drawNumber` must be a positive whole number, `offset` a whole number >= 0 and `notify` a boolean when present; `fetchDrawResults` rejects relay bodies over 5 MB with 413 (an empty body still means a scheduled run). Helpers in `_shared/validateInput.ts`, guarded by `scripts/ci/edgeInputValidation.spec.ts`.
Auth (#43, 2026-12-30): bearer secrets (service role key, CRON_SECRET) are checked in constant time with `bearerMatches` from `_shared/timingSafeEqual.ts`; guarded by `scripts/ci/constantTimeSecret.spec.ts`.
Errors: responses carry generic reasons only (`Database error`, `Unexpected error`, `Source fetch failed`, ...); details go to `console.error` logs (#44, 2026-12-30). Guarded by `scripts/ci/edgeGenericErrors.spec.ts`.
- `computeMatches`: matches saved sets against draws. It ends by invoking `sendNotifications`, but only when `notify` is not false: a catch-up passes `notify:false` for the older draws it backfilled, so a user back from days offline gets one push for the newest draw rather than one per draw (#108, 2026-12-30; policy in `lib/notificationPolicy.ts`).
- `sendNotifications`: claims the draw in `notification_runs` (primary key on `draw_number`) before sending, so a replayed or overlapping chain is a no-op; the claim is released if the run stops before sending anything (#89, 2026-12-30).
- `validateIap`, `deleteAccount`.
