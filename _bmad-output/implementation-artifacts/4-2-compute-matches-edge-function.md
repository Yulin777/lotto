# Story 4.2: Compute Matches Edge Function

Status: done

## Story

As a system,
I want matches computed automatically when new draw results arrive,
So that users see precomputed match data instantly when they open the app.

## Acceptance Criteria

1. **AC1:** Migration creates `matches` table: id (UUID PK), set_id (FK sets.id), draw_number (FK draws.draw_number), matched_numbers (int[]), strong_matched (bool), best_match_count (int), best_combination (int[6] nullable), percentile (float), revealed (bool default false), created_at (timestamptz)
2. **AC2:** Composite unique index on (set_id, draw_number)
3. **AC3:** RLS: users read own matches via subquery `auth.uid() = (SELECT user_id FROM sets WHERE sets.id = matches.set_id)`
4. **AC4:** `supabase/functions/computeMatches/index.ts` imports `lib/matchEngine.ts` and processes sets against a draw
5. **AC5:** Processes sets in batches (100 at a time), re-invokes itself with offset if more sets remain
6. **AC6:** Computes match for each set, batch inserts to `matches` table
7. **AC7:** Idempotent — skips if match exists for set_id + draw_number (ON CONFLICT DO NOTHING)
8. **AC8:** `fetchDrawResults` updated to invoke `computeMatches` on successful new draw insert
9. **AC9:** Auth: accepts service-role invocation (internal only)

## Tasks / Subtasks

- [ ] Task 1: Create matches table migration (AC: #1, #2, #3)
  - [ ] 1.1 Create `supabase/migrations/004_create_matches_table.sql`
  - [ ] 1.2 Table with all required columns, FKs, constraints
  - [ ] 1.3 Composite unique constraint on (set_id, draw_number)
  - [ ] 1.4 RLS policy: users read own matches via sets subquery
  - [ ] 1.5 Service role insert policy

- [ ] Task 2: Create computeMatches Edge Function (AC: #4, #5, #6, #7, #9)
  - [ ] 2.1 Create `supabase/functions/computeMatches/index.ts`
  - [ ] 2.2 Accept JSON body: `{ drawNumber: number, offset?: number }`
  - [ ] 2.3 Auth: verify service-role or CRON_SECRET
  - [ ] 2.4 Fetch draw from `draws` table by draw_number
  - [ ] 2.5 Fetch batch of sets (LIMIT 100 OFFSET offset)
  - [ ] 2.6 For each set, call `computeMatch()` from `lib/matchEngine.ts`
  - [ ] 2.7 Map MatchResult to matches table row (camelCase → snake_case)
  - [ ] 2.8 Batch insert with ON CONFLICT (set_id, draw_number) DO NOTHING
  - [ ] 2.9 If batch returned 100 sets, re-invoke self with offset + 100
  - [ ] 2.10 Return summary: { processed, inserted, skipped, hasMore }

- [ ] Task 3: Wire fetchDrawResults → computeMatches (AC: #8)
  - [ ] 3.1 In `fetchDrawResults/index.ts`, replace TODO with function invocation
  - [ ] 3.2 Invoke via `supabaseAdmin.functions.invoke('computeMatches', { body: { drawNumber } })`
  - [ ] 3.3 Fire-and-forget: don't await (pipeline continues independently)

- [ ] Task 4: Verify (AC: all)
  - [ ] 4.1 `npx tsc --noEmit` — clean
  - [ ] 4.2 `npx jest` — all tests pass (no regressions)

## Dev Notes

### Matches Table Schema

```sql
CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  set_id UUID NOT NULL REFERENCES sets(id) ON DELETE CASCADE,
  draw_number INTEGER NOT NULL REFERENCES draws(draw_number) ON DELETE CASCADE,
  matched_numbers INTEGER[] NOT NULL,
  strong_matched BOOLEAN NOT NULL,
  best_match_count INTEGER NOT NULL,
  best_combination INTEGER[],  -- nullable: null for standard 6-number sets
  percentile FLOAT NOT NULL,
  revealed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (set_id, draw_number)
);
```

### RLS Policies

```sql
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;

-- Users read their own matches (via sets ownership)
CREATE POLICY "Users read own matches" ON matches
  FOR SELECT USING (
    auth.uid() = (SELECT user_id FROM sets WHERE sets.id = matches.set_id)
  );

-- Service role can insert
CREATE POLICY "Service role inserts matches" ON matches
  FOR INSERT WITH CHECK (auth.role() = 'service_role');
```

### computeMatches Edge Function Pattern

Follow `fetchDrawResults/index.ts` patterns:
- Import from relative paths with `.ts` extension (Deno)
- Use `supabaseAdmin` from `_shared/supabaseAdmin.ts`
- JSON response helper
- Auth via service-role header or CRON_SECRET

```typescript
import { computeMatch, type SetInput } from '../../../lib/matchEngine.ts';
import type { DrawResult, MatchResult } from '../../../lib/types.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';

const BATCH_SIZE = 100;

Deno.serve(async (req) => {
  // Auth check
  const authHeader = req.headers.get('Authorization');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (authHeader !== `Bearer ${serviceRoleKey}` && authHeader !== `Bearer ${Deno.env.get('CRON_SECRET')}`) {
    return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
  }

  const { drawNumber, offset = 0 } = await req.json();
  // ... fetch draw, fetch sets batch, compute matches, insert
});
```

### Percentile Mapping

The `percentileLookup.ts` is in `features/reveal/` (client-side). For the Edge Function, we need the raw percentile values. Since percentileLookup returns formatted strings, define a simple inline percentile table in the Edge Function:

```typescript
const PERCENTILES: Record<string, number> = {
  '0': 0, '1': 43, '2': 82, '3': 97, '4': 99.8, '5': 99.99, '6': 99.9999,
  '0s': 14, '1s': 50, '2s': 86, '3s': 98, '4s': 99.9, '5s': 99.999, '6s': 100,
};

function getPercentile(matchCount: number, strongMatched: boolean): number {
  return PERCENTILES[`${matchCount}${strongMatched ? 's' : ''}`] ?? 0;
}
```

### Set → SetInput Mapping

The `sets` table has snake_case. Map to `SetInput` for `computeMatch()`:

```typescript
function mapSetRow(row: Record<string, unknown>): SetInput {
  return {
    numbers: row.numbers as number[],
    strongNumber: row.strong_number as number,
    setSize: row.set_size as 6 | 8 | 10 | 12,
  };
}
```

### Draw → DrawResult Mapping

Same as in `useDraws.ts` but for Edge Function:

```typescript
function mapDrawRow(row: Record<string, unknown>): DrawResult {
  return {
    drawNumber: row.draw_number as number,
    date: row.date as string,
    time: row.time as string,
    numbers: row.numbers as number[],
    strongNumber: row.strong_number as number,
    totalPrizes: row.total_prizes as number,
  };
}
```

### Self-Invocation for Batching

```typescript
if (sets.length === BATCH_SIZE) {
  // More sets may exist — invoke self with next offset
  const functionUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/computeMatches`;
  fetch(functionUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ drawNumber, offset: offset + BATCH_SIZE }),
  }).catch(err => console.error('[computeMatches] Self-invoke failed:', err));
}
```

Fire-and-forget: don't await the self-invocation.

### fetchDrawResults Integration

Replace the TODO on line 74:

```typescript
if (inserted) {
  // Fire-and-forget: invoke computeMatches for the new draw
  supabaseAdmin.functions.invoke('computeMatches', {
    body: { drawNumber: draw.drawNumber },
  }).catch(err => console.error('[fetchDrawResults] computeMatches invoke failed:', err));
}
```

### Existing Code Context

- **`supabase/functions/fetchDrawResults/index.ts`** — Upstream Edge Function, line 74 TODO to replace
- **`supabase/functions/_shared/supabaseAdmin.ts`** — Shared service-role client
- **`lib/matchEngine.ts`** — `computeMatch(set, draw)` returns `Result<MatchResult, Error>`
- **`lib/types.ts`** — `DrawResult`, `MatchResult`, `LottoSet`
- **`supabase/migrations/003_create_draws_table.sql`** — Reference for migration patterns

### File Locations

| File | Purpose |
|------|---------|
| `supabase/migrations/004_create_matches_table.sql` | Matches table (NEW) |
| `supabase/functions/computeMatches/index.ts` | Compute matches function (NEW) |
| `supabase/functions/fetchDrawResults/index.ts` | Wire downstream invocation (MODIFY) |

### What This Story Does NOT Do

- Does NOT implement client-side match reading hooks (Story 4.3)
- Does NOT implement pre-reveal shimmer UI (Story 4.3)
- Does NOT implement match reveal animation (Story 4.4)
- Does NOT add client-side tests for Edge Functions (Deno runtime, not Jest)
- Does NOT implement notifications (Story 10.2)

### References

- [Source: epics.md#Story 4.2] — Full acceptance criteria
- [Source: architecture.md#Eager Computation] — Match computation pipeline
- [Source: prd.md#FR32-FR36] — Match reveal requirements
- [Source: 3-3-fetch-draw-results-edge-function.md] — Edge Function patterns
- [Source: lib/matchEngine.ts] — Match computation engine (Story 4.1)

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6

### Debug Log References

### Completion Notes List

### File List
