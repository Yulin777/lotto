# Story 3.3: Fetch Draw Results Edge Function

Status: done

## Story

As a system,
I want to automatically fetch and store draw results from Pais.co.il,
So that users always have fresh results available.

## Acceptance Criteria

1. **AC1:** Supabase migration `003_create_draws_table.sql` creates the `draws` table with columns: `draw_number` (integer PK), `date` (date), `time` (text), `numbers` (integer[] with CHECK array_length=6), `strong_number` (integer CHECK 1-7), `total_prizes` (bigint), `created_at` (timestamptz default now()). RLS: public read (`select using (true)`), insert restricted to `service_role`
2. **AC2:** `supabase/functions/fetchDrawResults/index.ts` is a Deno Edge Function that serves as the HTTP handler
3. **AC3:** On invocation, the function calls `isResultsWindow()` from `lib/drawSchedule.ts` — if not in the results window, returns early with `{ skipped: true, reason: "not in results window" }` (HTTP 200)
4. **AC4:** When in the results window, fetches `https://www.pais.co.il/lotto/showMoreResults.aspx?fromIndex=0&amount=1` with a User-Agent header
5. **AC5:** Parses the response HTML using `parseLottoResults()` from `lib/paisParser.ts`. On parse failure: logs error, returns HTTP 200 with `{ error: true, reason: string }`, does NOT insert
6. **AC6:** On successful parse, inserts the draw into the `draws` table using the service role client. Uses `ON CONFLICT (draw_number) DO NOTHING` for idempotency — multiple executions never create duplicate draws
7. **AC7:** `supabase/functions/_shared/supabaseAdmin.ts` exports a service role Supabase client using `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` environment variables
8. **AC8:** On successful insert, logs the draw_number inserted and returns HTTP 200 with `{ inserted: true, drawNumber: N }`
9. **AC9:** On existing draw (conflict), returns HTTP 200 with `{ inserted: false, drawNumber: N, reason: "already exists" }`
10. **AC10:** Downstream invocations (computeMatches, sendNotifications) are NOT implemented — this story only implements fetchDrawResults. A `// TODO: invoke computeMatches (Story 4.2)` comment marks the extension point
11. **AC11:** DB column names use snake_case (`draw_number`, `strong_number`, `total_prizes`). The Edge Function maps from camelCase `DrawResult` to snake_case at the insert boundary
12. **AC12:** Edge Function imports from `lib/` use relative paths that work in Deno (`../../lib/paisParser.ts`, `../../lib/drawSchedule.ts`). These modules are pure TypeScript with zero Node/Deno-specific imports, making them importable from both Jest and Deno

## Tasks / Subtasks

- [x] Task 1: Create draws table migration (AC: #1)
  - [x] 1.1 Create `supabase/migrations/003_create_draws_table.sql`
  - [x] 1.2 Define table: `draw_number integer primary key`, `date date not null`, `time text`, `numbers integer[] not null check (array_length(numbers, 1) = 6)`, `strong_number integer not null check (strong_number between 1 and 7)`, `total_prizes bigint`, `created_at timestamptz default now() not null`
  - [x] 1.3 Enable RLS, create policy for public select (`using (true)`), create policy for service role insert (`with check (auth.role() = 'service_role')`)
  - [x] 1.4 Add descending index on `date` column: `create index idx_draws_date on draws(date desc)`

- [x] Task 2: Create shared service role client (AC: #7)
  - [x] 2.1 Create `supabase/functions/_shared/supabaseAdmin.ts`
  - [x] 2.2 Import `createClient` from Deno-compatible Supabase client: `import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'`
  - [x] 2.3 Export `supabaseAdmin` client using `Deno.env.get('SUPABASE_URL')` and `Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')`
  - [x] 2.4 Configure client with `auth: { autoRefreshToken: false, persistSession: false }`

- [x] Task 3: Implement fetchDrawResults Edge Function (AC: #2, #3, #4, #5, #6, #8, #9, #10, #11, #12)
  - [x] 3.1 Create `supabase/functions/fetchDrawResults/index.ts`
  - [x] 3.2 Import `isResultsWindow` from `../../lib/drawSchedule.ts`
  - [x] 3.3 Import `parseLottoResults` from `../../lib/paisParser.ts`
  - [x] 3.4 Import `supabaseAdmin` from `../_shared/supabaseAdmin.ts`
  - [x] 3.5 Implement Deno.serve handler:
    - Check `isResultsWindow()` — early return if false
    - Fetch Pais HTML with `fetch()` and `User-Agent` header
    - Parse with `parseLottoResults(html)`
    - On parse error: log and return error response
    - On success: map camelCase `DrawResult` to snake_case row, insert with `ON CONFLICT DO NOTHING`
    - Detect whether insert happened (check `data` length or `status` from Supabase insert)
    - Return appropriate response
  - [x] 3.6 Add `// TODO: invoke computeMatches (Story 4.2)` after successful insert
  - [x] 3.7 Handle fetch failures (network error, non-200 from Pais) — log and return error response

- [x] Task 4: Verify (AC: all)
  - [x] 4.1 `npx tsc --noEmit` on lib/ files — clean (excluded supabase/functions/ from tsconfig)
  - [x] 4.2 Manually review migration SQL for correctness
  - [x] 4.3 Verify Edge Function imports resolve correctly (relative paths from `supabase/functions/fetchDrawResults/` to `lib/`)

## Dev Notes

### CRITICAL: Deno Runtime for Edge Functions

Supabase Edge Functions run in **Deno**, not Node. Key differences:
- Use `Deno.serve()` not Express/Hono
- Use `Deno.env.get()` not `process.env`
- Use URL imports for Supabase client: `import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'`
- `fetch()` is globally available (no import needed)
- TypeScript runs natively (no build step)
- `lib/` modules imported via relative paths with `.ts` extension (Deno requires explicit extensions)

### Edge Function Handler Pattern

```typescript
import { corsHeaders } from '../_shared/cors.ts'; // if CORS needed

Deno.serve(async (req) => {
  try {
    // ... logic
    return new Response(JSON.stringify({ ok: true }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[fetchDrawResults] Unexpected error:', error);
    return new Response(JSON.stringify({ error: true, reason: String(error) }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
```

### camelCase to snake_case Mapping at Insert Boundary

The `DrawResult` interface uses camelCase (`drawNumber`, `strongNumber`, `totalPrizes`). The `draws` table uses snake_case (`draw_number`, `strong_number`, `total_prizes`). Map at the insert boundary:

```typescript
const row = {
  draw_number: draw.drawNumber,
  date: draw.date,
  time: draw.time,
  numbers: draw.numbers,
  strong_number: draw.strongNumber,
  total_prizes: draw.totalPrizes,
};
```

### Idempotent Insert with ON CONFLICT

Use the Supabase JS client's `upsert` with `ignoreDuplicates` or a raw `ON CONFLICT DO NOTHING`:

```typescript
const { data, error } = await supabaseAdmin
  .from('draws')
  .upsert(row, { onConflict: 'draw_number', ignoreDuplicates: true })
  .select();
```

If `data` is empty array and no error, the draw already existed. If `data` has one row, it was inserted.

### Results Window Early Exit

The Edge Function is intended to be triggered by a cron job every 15 minutes. Most invocations will be outside the results window (22:00-23:30 on Tue/Sat). The early exit avoids unnecessary Pais requests:

```typescript
if (!isResultsWindow()) {
  return new Response(JSON.stringify({ skipped: true, reason: 'not in results window' }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
```

### Pais Fetch Details

- URL: `https://www.pais.co.il/lotto/showMoreResults.aspx?fromIndex=0&amount=1`
- Method: GET
- Headers: `{ 'User-Agent': 'LottoApp/1.0' }` (minimal, sufficient)
- Response: HTML fragment with `<ol>` containing `<li>` draw items
- No auth, no cookies, no bot protection observed

### Existing Code Context

**`lib/paisParser.ts`** — `parseLottoResults(html: string): Result<DrawResult[], ParseError>`
- Returns `Result` — check `.ok` before accessing `.data`
- On success, `.data` is `DrawResult[]` (typically 1 element for `amount=1`)
- Uses `lib/result.ts` for `ok()`/`err()` helpers

**`lib/drawSchedule.ts`** — `isResultsWindow(now?: Date): boolean`
- Returns `true` between 22:00-23:30 Israel time on Tue/Sat
- When called without args, uses `getAdjustedNow()` (device time + serverTimeOffset)
- In Edge Function context, server clock is authoritative — no offset needed

**`lib/types.ts`** — `DrawResult` interface with `drawNumber`, `date`, `time`, `numbers`, `strongNumber`, `totalPrizes`

**`supabase/migrations/001_events.sql`** — Existing migration (events table)
**`supabase/migrations/002_create_sets_table.sql`** — Existing migration (saved_sets table)

### Migration Naming Convention

Existing migrations follow the pattern: `00N_description.sql`. The draws migration should be `003_create_draws_table.sql`.

### Service Role Client Security

The `SUPABASE_SERVICE_ROLE_KEY` bypasses RLS. This is intentional — the Edge Function needs to insert into `draws` which is restricted to service role. These env vars are automatically available in Supabase Edge Functions when deployed.

### File Locations

| File | Purpose |
|------|---------|
| `supabase/migrations/003_create_draws_table.sql` | Draws table DDL + RLS + index (NEW) |
| `supabase/functions/_shared/supabaseAdmin.ts` | Service role Supabase client (NEW) |
| `supabase/functions/fetchDrawResults/index.ts` | Edge Function handler (NEW) |
| `lib/paisParser.ts` | HTML parser (EXISTS — import) |
| `lib/drawSchedule.ts` | Draw schedule service (EXISTS — import) |
| `lib/types.ts` | DrawResult type (EXISTS — import type) |
| `lib/result.ts` | Result type (EXISTS — used by parser) |

### What This Story Does NOT Do

- Does NOT implement cron scheduling (that's a Supabase dashboard/CLI config, not code)
- Does NOT implement computeMatches, sendNotifications, or precomputeAnalytics (Stories 4.2, 10.2, 7.4)
- Does NOT implement client-side hooks or UI for displaying results (Story 3.5)
- Does NOT fetch historical draws (Story 3.4)
- Does NOT implement the results screen (Story 3.5)
- Does NOT create integration tests requiring local Supabase (deferred — no local Supabase setup yet)
- Does NOT handle Double Lotto results (deferred to Phase 2)

### Architecture Compliance

- **AR9:** fetchDrawResults is the first Edge Function in the pipeline. Downstream chaining points are marked with TODO comments
- **AR10:** Parser imported from `lib/paisParser.ts` — pure TS, zero Deno deps
- **AR12:** DrawScheduleService imported from `lib/drawSchedule.ts` — pure function module
- **AR14:** Result<T, E> pattern used by parser — Edge Function checks `.ok` flag
- **NFR13:** Parse failure does not crash — returns structured error, no DB write
- **NFR17:** Designed for 15-minute polling via cron
- **NFR18:** Validation via parser rejects malformed data before insert
- **NFR19:** Deployed as Supabase Edge Function — hot-swappable without app update

### Previous Story Intelligence (Story 3.2 Patterns)

- Pure TypeScript modules in `lib/` work well — zero-dep approach is proven
- `Intl.DateTimeFormat` with `Asia/Jerusalem` handles Israel timezone correctly
- `hourCycle: 'h23'` added to prevent midnight=24 cross-runtime issue
- Tests co-located with `.spec.ts` extension
- Named exports (not default exports)
- `import type` for type-only imports

### References

- [Source: epics.md#Story 3.3] — Full acceptance criteria from epic breakdown
- [Source: prd.md#FR23] — System fetches draw results from Pais.co.il after each draw
- [Source: prd.md#FR24] — System validates fetched draw data before storing
- [Source: prd.md#NFR13] — Pipeline failure graceful degradation
- [Source: prd.md#NFR17] — Poll interval <=15 minutes during result windows
- [Source: prd.md#NFR18] — Pipeline tolerates page structure changes
- [Source: prd.md#NFR19] — Pipeline deployed as Supabase Edge Function
- [Source: architecture.md#AR9] — Edge Function pipeline definition
- [Source: architecture.md#AR10] — Pais parser in lib/, pure TS
- [Source: architecture.md#AR14] — Result<T, E> pattern
- [Source: pais-api-spike.md#Draw Results (HTML)] — Endpoint details, parameters, HTML structure
- [Source: lib/paisParser.ts] — Existing parser implementation
- [Source: lib/drawSchedule.ts] — Existing draw schedule service
- [Source: lib/types.ts] — DrawResult interface

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6

### Debug Log References

### Completion Notes List

- Created draws table migration with PK on draw_number, RLS (public read, service role insert), and date DESC index
- Created shared supabaseAdmin service role client for Edge Functions (Deno, esm.sh import)
- Implemented fetchDrawResults Edge Function: results window early exit, Pais fetch, paisParser integration, idempotent upsert, structured JSON responses, TODO comments for downstream chaining
- Added `supabase/functions` to tsconfig exclude to avoid Deno type conflicts with project tsc
- All 168 existing tests pass, no regressions

### File List

- supabase/migrations/003_create_draws_table.sql (NEW)
- supabase/functions/_shared/supabaseAdmin.ts (NEW)
- supabase/functions/fetchDrawResults/index.ts (NEW)
- tsconfig.json (MODIFIED — added exclude for supabase/functions)
