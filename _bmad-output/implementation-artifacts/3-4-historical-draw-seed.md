# Story 3.4: Historical Draw Seed

Status: done

## Story

As a developer,
I want a one-time seed script that backfills historical draw results,
So that analytics and match features have comprehensive data from day one.

## Acceptance Criteria

1. **AC1:** A seed script exists at `supabase/functions/seedHistoricalDraws/index.ts` as a Supabase Edge Function that can be invoked manually
2. **AC2:** The script fetches draws in batches of 100 from `showMoreResults.aspx?fromIndex=N&amount=100` (N = 0, 100, 200, ...)
3. **AC3:** Each batch is parsed with `parseLottoResults()` from `lib/paisParser.ts`
4. **AC4:** Only draws from draw 2254 onward are inserted (post-Strong Number change to 1-7 range)
5. **AC5:** Inserts use `ON CONFLICT (draw_number) DO NOTHING` for idempotency — re-running the seed is safe
6. **AC6:** 1-2 second delay between batch requests to respect Pais rate limits
7. **AC7:** Logs progress per batch: batch number, draws parsed, draws inserted, any parse errors
8. **AC8:** Returns a summary response: total draws fetched, total inserted, total skipped (existing), total parse errors
9. **AC9:** Protected by `CRON_SECRET` auth header (same pattern as `fetchDrawResults`)
10. **AC10:** Expected volume: ~1654 draws across ~17 batches, ~30-40 seconds total runtime with delays

## Tasks / Subtasks

- [x] Task 1: Implement seedHistoricalDraws Edge Function (AC: #1, #2, #3, #4, #5, #6, #7, #8, #9)
  - [x] 1.1 Create `supabase/functions/seedHistoricalDraws/index.ts`
  - [x] 1.2 Import `parseLottoResults` from `../../../lib/paisParser.ts` and `supabaseAdmin` from `../_shared/supabaseAdmin.ts`
  - [x] 1.3 Implement auth check using `CRON_SECRET` (same pattern as fetchDrawResults)
  - [x] 1.4 Implement batch loop: start at `fromIndex=0`, fetch `amount=100`, increment by 100 until no draws returned
  - [x] 1.5 Parse each batch with `parseLottoResults(html)`
  - [x] 1.6 Filter out draws with `drawNumber < 2254` (pre-Strong Number change)
  - [x] 1.7 Map each `DrawResult` to snake_case row (reuse `toSnakeCase` pattern from fetchDrawResults)
  - [x] 1.8 Bulk insert with `supabaseAdmin.from('draws').upsert(rows, { onConflict: 'draw_number', ignoreDuplicates: true })`
  - [x] 1.9 Add 1.5 second delay between batch requests
  - [x] 1.10 Log progress per batch with parsed count, eligible count, and running total
  - [x] 1.11 Accumulate totals: totalFetched, totalInserted, totalSkipped, totalParseErrors
  - [x] 1.12 Return summary JSON response with all totals + batch count
  - [x] 1.13 Add 10s timeout per fetch request (AbortSignal.timeout)
  - [x] 1.14 Handle fetch/parse errors per batch gracefully — log and continue to next batch

- [x] Task 2: Verify (AC: all)
  - [x] 2.1 `npx tsc --noEmit` — clean (supabase/functions excluded)
  - [x] 2.2 Review Edge Function for correct imports and logic
  - [x] 2.3 Verify idempotency pattern matches fetchDrawResults

## Dev Notes

### Batch Fetching Strategy

Pais `showMoreResults.aspx` supports pagination via `fromIndex` and `amount` parameters. Results come newest-first (descending by draw number). The batch loop should:

1. Start at `fromIndex=0` (latest draws)
2. Fetch `amount=100` per batch
3. If the batch returns fewer than 100 draws (or 0), stop — we've reached the end
4. Increment `fromIndex` by 100 for the next batch
5. Continue until all draws are fetched

The total number of draws from 2254 to ~3907 is ~1654, requiring ~17 batches.

### Draw 2254 Cutoff

Before draw 2254 (~May 2011), the Strong Number range was 1-8. After draw 2254, it changed to 1-7. The parser validates `strongNumber` in range 1-7, so pre-2254 draws with `strongNumber=8` would fail validation. Rather than modifying the parser, filter by `drawNumber >= 2254` after parsing.

Note: The parser will skip draws with `strongNumber=8` anyway (validation failure), but explicitly filtering by draw number is clearer and avoids logging spurious parse errors for known-invalid historical draws.

### Rate Limiting

No explicit rate limiting was observed during the Pais API spike, but being a good citizen means adding delays between batch requests. 1.5 seconds between batches results in ~25 seconds of delay across 17 batches, plus fetch/parse time, for ~30-40 seconds total.

### Idempotency

The `upsert` with `ignoreDuplicates: true` ensures re-running the seed is safe. Draws that already exist in the DB are silently skipped. This means:
- Safe to run multiple times
- Safe to run after `fetchDrawResults` has already inserted recent draws
- Can be used to "catch up" if some batches failed previously

### Runtime Considerations

Supabase Edge Functions have a default execution timeout. The free tier allows up to 150 seconds. With ~17 batches at 1.5s delay each plus fetch/parse time, the seed should complete within 60 seconds — well under the limit.

### Existing Code Context

**`supabase/functions/fetchDrawResults/index.ts`** — Pattern to follow:
- Auth check with `CRON_SECRET`
- `toSnakeCase()` mapper for DrawResult to DB row
- `jsonResponse()` helper
- Import paths: `../../../lib/paisParser.ts`, `../_shared/supabaseAdmin.ts`

**`supabase/functions/_shared/supabaseAdmin.ts`** — Service role client (EXISTS — import)

**`lib/paisParser.ts`** — `parseLottoResults(html): Result<DrawResult[], ParseError>` (EXISTS — import)

### File Locations

| File | Purpose |
|------|---------|
| `supabase/functions/seedHistoricalDraws/index.ts` | Seed Edge Function (NEW) |
| `supabase/functions/_shared/supabaseAdmin.ts` | Service role client (EXISTS — import) |
| `lib/paisParser.ts` | HTML parser (EXISTS — import) |
| `lib/types.ts` | DrawResult type (EXISTS — import type) |

### What This Story Does NOT Do

- Does NOT modify the `draws` table schema (created in Story 3.3)
- Does NOT set up cron scheduling (seed is manual one-time invocation)
- Does NOT fetch Double Lotto results (deferred to Phase 2)
- Does NOT implement any client-side UI
- Does NOT implement analytics precomputation (Story 7.4)

### Architecture Compliance

- **AR9:** Part of the Edge Function pipeline
- **AR10:** Reuses `lib/paisParser.ts` — pure TS, zero Deno deps
- **AR14:** Result<T, E> pattern from parser
- **NFR18:** Validation via parser rejects malformed data

### References

- [Source: epics.md#Story 3.4] — Acceptance criteria
- [Source: pais-api-spike.md#Draw Results] — Pagination parameters, batch strategy
- [Source: pais-api-spike.md#Strong Number Historical Change] — Draw 2254 cutoff
- [Source: pais-api-spike.md#Draw Number Range] — Lotto draws range 1080-3907
- [Source: architecture.md#Data Architecture] — draws table, RLS, growth
- [Source: supabase/functions/fetchDrawResults/index.ts] — Pattern reference

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6

### Debug Log References

### Completion Notes List

- Implemented seedHistoricalDraws Edge Function with batch fetching (100 per batch), draw 2254+ filtering, idempotent upsert, 1.5s inter-batch delay, 10s fetch timeout, per-batch error handling (continue on failure), progress logging, and summary response
- Auth check with CRON_SECRET, same pattern as fetchDrawResults
- Response body cancelled on HTTP errors to prevent connection leaks
- All 168 existing tests pass, no regressions

### File List

- supabase/functions/seedHistoricalDraws/index.ts (NEW)
