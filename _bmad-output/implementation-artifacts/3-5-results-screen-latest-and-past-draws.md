# Story 3.5: Results Screen — Latest & Past Draws

Status: done

## Story

As a user,
I want to see the latest draw results and browse past draws,
So that I know what numbers won and can track results over time.

## Acceptance Criteria

1. **AC1:** Jackpot card displays at top as hero element: full-width card, 42px+ Courier bold amount, draw info (number, date)
2. **AC2:** `features/results/useJackpot.ts` hook fetches from Pais `getNextLotteryDate.ashx?type=1` (`firstPrize` field) with query key `['jackpot']`
3. **AC3:** Latest draw results displayed below jackpot with winning numbers in round circles (border-radius full, Courier 600) + Strong Number in gold circle
4. **AC4:** Past draws displayed in scrollable FlashList, most recent first
5. **AC5:** Each draw card shows: draw number, date, 6 number circles + strong number gold circle, total prizes
6. **AC6:** `features/results/useDraws.ts` hook with query keys: `['draws', 'latest']`, `['draws', 'history']`
7. **AC7:** TanStack Query used for all data fetching with `staleTime` from `DrawScheduleService.getStaleTime()`
8. **AC8:** Skeleton screens shown during loading (never spinners)
9. **AC9:** Supabase snake_case mapped to TypeScript camelCase at query boundary
10. **AC10:** Pull-to-refresh triggers refetch on both draws and jackpot
11. **AC11:** Results screen layout accommodates future Results Drop animation insertion point (Epic 5)
12. **AC12:** `resultsScreen.spec.tsx` verifies: skeleton shown during loading, draw cards rendered when data available, pull-to-refresh triggers refetch

## Tasks / Subtasks

- [x] Task 1: Create useDraws hook (AC: #6, #7, #9)
  - [x]1.1 Create `features/results/useDraws.ts`
  - [x]1.2 Implement `useLatestDraw()` — query key `['draws', 'latest']`, fetches from `draws` table ordered by `draw_number DESC LIMIT 1`, maps snake_case to camelCase DrawResult
  - [x]1.3 Implement `useDrawHistory()` — query key `['draws', 'history']`, fetches from `draws` table ordered by `draw_number DESC LIMIT 50`, maps to DrawResult[]
  - [x]1.4 Set `staleTime: getStaleTime()` from `lib/drawSchedule.ts` for both queries
  - [x]1.5 Export both hooks

- [x] Task 2: Create useJackpot hook (AC: #2)
  - [x]2.1 Create `features/results/useJackpot.ts`
  - [x]2.2 Fetch from `https://www.pais.co.il/include/getNextLotteryDate.ashx?type=1` (JSON response)
  - [x]2.3 Extract `firstPrize` field from response, parse as number
  - [x]2.4 Query key `['jackpot']`, staleTime from `getStaleTime()`
  - [x]2.5 Return `{ jackpot: number | null, isLoading, refetch }`

- [x] Task 3: Create DrawCard component (AC: #3, #5)
  - [x]3.1 Create `features/results/components/drawCard.tsx`
  - [x]3.2 Display draw number and formatted date
  - [x]3.3 Render 6 number circles (34px, border-radius full, Courier 600, primary color fill) in a row
  - [x]3.4 Render strong number in gold circle (same size, strong color fill)
  - [x]3.5 Display total prizes formatted with commas and shekel symbol
  - [x]3.6 Card styling: surface background, rounded corners, padding, shadow (light) / border (dark)

- [x] Task 4: Create JackpotCard component (AC: #1)
  - [x]4.1 Create `features/results/components/jackpotCard.tsx`
  - [x]4.2 Full-width card with prominent amount display (42px+ Courier bold)
  - [x]4.3 Show draw info (next draw number and date if available)
  - [x]4.4 Format jackpot amount with commas and shekel symbol
  - [x]4.5 Skeleton state when loading

- [x] Task 5: Create skeleton components (AC: #8)
  - [x]5.1 Create `features/results/components/drawCardSkeleton.tsx` — matches DrawCard layout shape with pulsing animation
  - [x]5.2 Create `features/results/components/jackpotCardSkeleton.tsx` — matches JackpotCard layout shape

- [x] Task 6: Implement ResultsScreen (AC: #4, #10, #11)
  - [x]6.1 Rewrite `features/results/resultsScreen.tsx`
  - [x]6.2 Wire useJackpot, useLatestDraw, useDrawHistory hooks
  - [x]6.3 JackpotCard at top (hero), latest draw card highlighted, past draws in FlashList
  - [x]6.4 Pull-to-refresh via RefreshControl on FlashList — refetches all queries
  - [x]6.5 Skeleton screens during loading states
  - [x]6.6 Leave insertion point comment for Results Drop animation (Epic 5)

- [x] Task 7: Write tests (AC: #12)
  - [x]7.1 Create `features/results/resultsScreen.spec.tsx`
  - [x]7.2 Test: skeleton shown during loading
  - [x]7.3 Test: draw cards rendered when data available
  - [x]7.4 Test: pull-to-refresh triggers refetch

- [x] Task 8: Verify (AC: all)
  - [x]8.1 `npx tsc --noEmit` — clean
  - [x]8.2 `npx jest` — all tests pass
  - [x]8.3 Verify no regressions in existing tests

## Dev Notes

### Number Circle Rendering for Draw Cards

Reuse the visual styling from `NumberCell` but as a **display-only** component (no press handler, no animation). Draw result circles should be:
- 34px diameter (slightly smaller than the interactive 44px)
- Border-radius full (circle)
- Courier 600 font, 16px
- Regular numbers: primary color fill (`#DC2626` / `#EF4444` dark) with white text
- Strong number: strong color fill (`#F59E0B` / `#FBBF24` dark) with white text

Create a simple `ResultBall` component inside `drawCard.tsx` rather than reusing `NumberCell` (which has press/animation/haptic logic).

### snake_case to camelCase Mapping

Map at the query boundary in the hooks:

```typescript
function mapDraw(row: any): DrawResult {
  return {
    drawNumber: row.draw_number,
    date: row.date,
    time: row.time,
    numbers: row.numbers,
    strongNumber: row.strong_number,
    totalPrizes: row.total_prizes,
  };
}
```

### Jackpot Fetch — Client-Side Direct

The jackpot endpoint (`getNextLotteryDate.ashx?type=1`) returns JSON and requires no auth. Fetch directly from the client via TanStack Query (no Edge Function needed). The response shape:

```json
{
  "firstPrize": "22000000",
  "secondPrize": "...",
  "LotteryNumber": "3908",
  "nextLottoryDate": "...",
  "displayDate": "22/03/26",
  "displayTime": "22:45"
}
```

Note: This fetch may fail due to CORS in dev/web. On native (React Native), there are no CORS restrictions. Handle errors gracefully — jackpot is supplementary, not critical.

### Formatting Helpers

- **Shekel amount:** `new Intl.NumberFormat('he-IL', { style: 'currency', currency: 'ILS', maximumFractionDigits: 0 }).format(amount)`
- **Date:** Use ISO date string from DrawResult, format as `DD MMM YYYY`

### FlashList Configuration

```typescript
<FlashList
  data={draws}
  renderItem={({ item }) => <DrawCard draw={item} />}
  estimatedItemSize={120}
  keyExtractor={(item) => String(item.drawNumber)}
/>
```

Note: FlashList v2.0.2 — `estimatedItemSize` was removed in v2. Use without it or check v2 API.

### Pull-to-Refresh Pattern

```typescript
const { refetch: refetchDraws } = useDrawHistory();
const { refetch: refetchJackpot } = useJackpot();
const [refreshing, setRefreshing] = useState(false);

const onRefresh = useCallback(async () => {
  setRefreshing(true);
  await Promise.all([refetchDraws(), refetchJackpot()]);
  setRefreshing(false);
}, [refetchDraws, refetchJackpot]);
```

### Testing Strategy

Mock TanStack Query hooks with `jest.mock`. Test three states:
1. **Loading:** Hooks return `isLoading: true` → skeleton components rendered
2. **Data:** Hooks return mock DrawResult data → draw cards rendered with correct numbers
3. **Pull-to-refresh:** Trigger refresh control → verify refetch called

### Existing Code Context

**`features/results/resultsScreen.tsx`** — Currently a placeholder. Will be rewritten.
**`features/sets/components/numberCell.tsx`** — Interactive number circle. Reference for styling but don't import (different use case).
**`lib/queryClient.ts`** — QueryClient config. Default staleTime 5min, gcTime 24hr.
**`lib/supabase.ts`** — Supabase client. Import for queries.
**`lib/drawSchedule.ts`** — `getStaleTime()` for query staleTime.
**`lib/types.ts`** — `DrawResult` interface.
**`constants/Colors.ts`** — Color constants (`C.primary`, `C.strong`, etc.).

### File Locations

| File | Purpose |
|------|---------|
| `features/results/useDraws.ts` | Draw data hooks (NEW) |
| `features/results/useJackpot.ts` | Jackpot hook (NEW) |
| `features/results/components/drawCard.tsx` | Draw result card (NEW) |
| `features/results/components/jackpotCard.tsx` | Jackpot hero card (NEW) |
| `features/results/components/drawCardSkeleton.tsx` | Draw card skeleton (NEW) |
| `features/results/components/jackpotCardSkeleton.tsx` | Jackpot card skeleton (NEW) |
| `features/results/resultsScreen.tsx` | Results screen (REWRITE) |
| `features/results/resultsScreen.spec.tsx` | Screen tests (NEW) |

### What This Story Does NOT Do

- Does NOT implement Results Drop animation (Epic 5, Story 5.3)
- Does NOT implement draw-day banner (Epic 5, Story 5.1)
- Does NOT implement pulsing placeholder for pending results (Story 3.6)
- Does NOT implement match highlighting on draw cards (Epic 4)
- Does NOT implement jackpot shimmer animation (P2)
- Does NOT implement pagination for draw history (50 most recent is sufficient for now)

### References

- [Source: epics.md#Story 3.5] — Full acceptance criteria
- [Source: prd.md#FR26-FR28] — View results, browse past draws, jackpot display
- [Source: architecture.md#TanStack Query] — Query keys, staleTime, persistence
- [Source: ux-design-specification.md#Results Screen] — Layout, card design, colors
- [Source: pais-api-spike.md#Next Draw Date + Jackpot] — Jackpot endpoint details
- [Source: features/sets/components/numberCell.tsx] — Number circle visual reference
- [Source: lib/drawSchedule.ts] — getStaleTime() for query configuration

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6

### Debug Log References

### Completion Notes List

- Created useDraws hook (useLatestDraw, useDrawHistory) with snake_case→camelCase mapping, staleTime from DrawScheduleService
- Created useJackpot hook fetching from Pais getNextLotteryDate.ashx
- Created DrawCard with ResultBall circles (34px, Courier 600, primary/strong colors)
- Created JackpotCard with 42px Courier bold amount, inline skeleton state
- Created DrawCardSkeleton matching card layout shape
- Rewrote ResultsScreen with FlashList, pull-to-refresh, skeleton loading, Results Drop insertion point comment
- 3 tests: skeleton loading, data rendering, pull-to-refresh refetch
- All 171 tests pass, no regressions

### File List

- features/results/useDraws.ts (NEW)
- features/results/useJackpot.ts (NEW)
- features/results/components/drawCard.tsx (NEW)
- features/results/components/jackpotCard.tsx (NEW)
- features/results/components/drawCardSkeleton.tsx (NEW)
- features/results/resultsScreen.tsx (REWRITE)
- features/results/resultsScreen.spec.tsx (NEW)
