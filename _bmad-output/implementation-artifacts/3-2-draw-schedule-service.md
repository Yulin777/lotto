# Story 3.2: DrawScheduleService

Status: done

## Story

As a developer,
I want a single source of truth for draw timing and schedule logic,
So that all features (stale checking, draw-day mode, pipeline scheduling) use consistent timing.

## Acceptance Criteria

1. **AC1:** `lib/drawSchedule.ts` exports pure functions: `getNextDrawTime()`, `isDrawDay()`, `isResultsWindow()`, `getStaleTime()`, `isResultStale(drawDate)` (AR12)
2. **AC2:** Draw days are Tuesday (2) and Saturday (6) — these are the only days `isDrawDay()` returns `true`
3. **AC3:** `isResultsWindow()` returns `true` between 22:00-23:30 Israel time on draw days only
4. **AC4:** `getNextDrawTime()` returns a `Date` object representing the next upcoming draw time (22:00 on the next Tuesday or Saturday)
5. **AC5:** `getStaleTime()` returns milliseconds until the next draw window — suitable for use as TanStack Query `staleTime` value
6. **AC6:** `isResultStale(drawDate)` accepts a draw date string (ISO 8601) and returns `true` if a newer draw should have occurred since that date
7. **AC7:** `serverTimeOffset` correction is applied — the difference between device clock and last known Supabase server time. All time calculations use `getAdjustedNow()` internally which adds the offset to `Date.now()` (NFR16)
8. **AC8:** `setServerTimeOffset(offsetMs: number)` is exported so the auth/sync layer can update the offset when a Supabase response includes a server timestamp
9. **AC9:** Works offline without network dependency — uses device time + stored offset (NFR16)
10. **AC10:** All functions are pure (given a `now` parameter or using `getAdjustedNow()`) and have no React, Deno, or Node dependencies — importable by Edge Functions and client code alike (AR12)
11. **AC11:** `drawSchedule.spec.ts` verifies: correct next draw for all 7 days of the week, `isDrawDay` true only on Tue/Sat, `isResultsWindow` boundaries (21:59 false, 22:00 true, 23:30 true, 23:31 false), `getStaleTime` calculations, midnight boundary (23:59 Tue -> 00:01 Wed transitions), `isResultStale` for various draw dates, `serverTimeOffset` application shifts all calculations correctly
12. **AC12:** Module uses Israel timezone (Asia/Jerusalem, UTC+2 / UTC+3 DST) for all day-of-week and time-of-day checks — not the device's local timezone

## Tasks / Subtasks

- [ ] Task 1: Define module constants and types (AC: #2, #3, #12)
  - [ ] 1.1 Create `lib/drawSchedule.ts` with named exports
  - [ ] 1.2 Define constants: `DRAW_DAYS` as `[2, 6]` (Tuesday, Saturday per JS `Date.getDay()`), `RESULTS_WINDOW_START` as `22` (hour), `RESULTS_WINDOW_END_HOUR` as `23`, `RESULTS_WINDOW_END_MINUTE` as `30`, `DRAW_TIME_HOUR` as `22`, `DRAW_TIME_MINUTE` as `0`, `ISRAEL_TIMEZONE` as `'Asia/Jerusalem'`
  - [ ] 1.3 Define `NextDrawInfo` type: `{ date: Date; isToday: boolean }`

- [ ] Task 2: Implement timezone-aware helpers (AC: #7, #8, #9, #12)
  - [ ] 2.1 Implement module-level `let _serverTimeOffset = 0` variable
  - [ ] 2.2 Export `setServerTimeOffset(offsetMs: number): void` to update the offset
  - [ ] 2.3 Export `getServerTimeOffset(): number` for testing/debugging
  - [ ] 2.4 Implement `getAdjustedNow(): Date` — returns `new Date(Date.now() + _serverTimeOffset)`
  - [ ] 2.5 Implement `getIsraelTime(date: Date)` helper — returns `{ dayOfWeek, hours, minutes }` in Israel timezone. Use `Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jerusalem', ... })` to extract components. This avoids any Node/Deno dependency — `Intl` is available in all target runtimes (RN, Deno, modern browsers).

- [ ] Task 3: Implement `isDrawDay()` (AC: #1, #2, #10)
  - [ ] 3.1 Signature: `isDrawDay(now?: Date): boolean`
  - [ ] 3.2 If `now` not provided, use `getAdjustedNow()`
  - [ ] 3.3 Get Israel timezone day-of-week from `now`
  - [ ] 3.4 Return `true` if day is Tuesday (2) or Saturday (6)

- [ ] Task 4: Implement `isResultsWindow()` (AC: #1, #3, #10)
  - [ ] 4.1 Signature: `isResultsWindow(now?: Date): boolean`
  - [ ] 4.2 If `now` not provided, use `getAdjustedNow()`
  - [ ] 4.3 Return `true` only if `isDrawDay(now)` is `true` AND Israel time is between 22:00 and 23:30 (inclusive of start, inclusive of end minute)

- [ ] Task 5: Implement `getNextDrawTime()` (AC: #1, #4, #10)
  - [ ] 5.1 Signature: `getNextDrawTime(now?: Date): Date`
  - [ ] 5.2 If `now` not provided, use `getAdjustedNow()`
  - [ ] 5.3 Get current Israel timezone day-of-week and time
  - [ ] 5.4 If today is a draw day and current time is before 22:00 Israel time, return today at 22:00 Israel time
  - [ ] 5.5 Otherwise, find the next Tuesday or Saturday (whichever comes first) and return that day at 22:00 Israel time
  - [ ] 5.6 Handle week wrap-around correctly (e.g., Saturday after 22:00 -> next Tuesday)
  - [ ] 5.7 Return a proper `Date` object (UTC) representing 22:00 Israel time on the target day

- [ ] Task 6: Implement `getStaleTime()` (AC: #1, #5, #10)
  - [ ] 6.1 Signature: `getStaleTime(now?: Date): number`
  - [ ] 6.2 Calculate milliseconds from `now` (or `getAdjustedNow()`) to the next draw time via `getNextDrawTime(now)`
  - [ ] 6.3 Return the difference in milliseconds — this value is used directly as TanStack Query `staleTime`
  - [ ] 6.4 If currently in the results window (draw happening now), return `0` (data should be considered stale and refetched actively)

- [ ] Task 7: Implement `isResultStale()` (AC: #1, #6, #10)
  - [ ] 7.1 Signature: `isResultStale(drawDate: string, now?: Date): boolean`
  - [ ] 7.2 Parse `drawDate` as ISO 8601 date string (e.g., "2026-03-17")
  - [ ] 7.3 Determine if at least one draw should have occurred after the given draw date and before `now`
  - [ ] 7.4 Logic: find the next draw time after the draw date. If that time is in the past relative to `now`, the result is stale.
  - [ ] 7.5 This is used to determine if the latest draw result in the DB is outdated (a newer draw should exist)

- [ ] Task 8: Write unit tests (AC: #11)
  - [ ] 8.1 Create `lib/drawSchedule.spec.ts`
  - [ ] 8.2 Test `isDrawDay()`: true on Tuesday (multiple times of day), true on Saturday, false on Mon/Wed/Thu/Fri/Sun
  - [ ] 8.3 Test `isResultsWindow()`: false on non-draw days even during 22:00-23:30 hours, false on draw day before 22:00 (21:59), true at exactly 22:00 on draw day, true at 23:00, true at 23:30, false at 23:31
  - [ ] 8.4 Test `getNextDrawTime()`: from Monday -> next Tuesday 22:00, from Tuesday 10:00 -> same Tuesday 22:00, from Tuesday 23:00 -> next Saturday 22:00, from Saturday 23:30 -> next Tuesday 22:00, from Wednesday -> next Saturday 22:00, from Sunday -> next Tuesday 22:00
  - [ ] 8.5 Test `getStaleTime()`: returns positive ms before draw, returns 0 during results window, returns ms to next draw after current draw concludes
  - [ ] 8.6 Test `isResultStale()`: draw from last Tuesday is stale on Wednesday, draw from today is not stale, draw from last Saturday is not stale on Sunday before Tuesday
  - [ ] 8.7 Test midnight boundary: 23:59 Tuesday -> `isDrawDay` true, 00:01 Wednesday -> `isDrawDay` false
  - [ ] 8.8 Test `serverTimeOffset`: set offset to +60000ms (1 minute), verify all functions shift their calculations accordingly
  - [ ] 8.9 All tests pass a fixed `now` Date parameter — never rely on system clock for deterministic tests
  - [ ] 8.10 Test DST transition: verify behavior around Israel DST change (late March / late October) by passing dates in both standard and daylight periods

- [ ] Task 9: Verify (AC: all)
  - [ ] 9.1 `npx tsc --noEmit` — clean
  - [ ] 9.2 `npx jest lib/drawSchedule.spec.ts` — all pass
  - [ ] 9.3 Verify module has zero Node/Deno/RN imports by checking import statements — only `lib/result.ts` import (if used) and standard TypeScript/Intl APIs

## Dev Notes

### CRITICAL: Israel Timezone Handling

All draw schedule logic must operate in Israel time (`Asia/Jerusalem`), NOT the device's local timezone. Israeli Lotto draws happen at fixed Israel local times regardless of where the user's phone is.

Use `Intl.DateTimeFormat` with `timeZone: 'Asia/Jerusalem'` to extract day-of-week and hour/minute in Israel time. This works across all target runtimes:
- React Native (Hermes/JSC): `Intl.DateTimeFormat` supported
- Deno (Edge Functions): `Intl.DateTimeFormat` supported
- Jest (Node): `Intl.DateTimeFormat` supported

**Example helper pattern:**
```typescript
function getIsraelTime(date: Date): { dayOfWeek: number; hours: number; minutes: number } {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jerusalem',
    weekday: 'short', // or use hourCycle
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  });
  // Parse the formatted parts to extract components
  const parts = formatter.formatToParts(date);
  // ... extract from parts
}
```

**Israel DST:** Israel observes DST (IDT, UTC+3) from late March to late October, and IST (UTC+2) otherwise. By using `Intl.DateTimeFormat` with the timezone string, DST transitions are handled automatically.

### constructing a Date at 22:00 Israel Time

To create a `Date` object representing 22:00 Israel time on a specific day, you cannot simply set hours in UTC. Instead:
1. Start with the target date at midnight UTC
2. Format it in Israel timezone to find the UTC offset for that date
3. Adjust accordingly, OR
4. Use an iterative approach: create a candidate UTC date, check what Israel time it maps to, and adjust

A pragmatic approach: use `Date.UTC()` to create a candidate, then adjust by the known offset. Since Israel is UTC+2 or UTC+3, 22:00 Israel = 20:00 UTC (winter) or 19:00 UTC (summer). Use `Intl.DateTimeFormat` to determine which offset applies.

### Module Design: Pure Functions with Optional `now` Parameter

Every exported function accepts an optional `now?: Date` parameter. This serves two purposes:
1. **Testability:** Tests pass fixed dates for deterministic assertions
2. **Production:** When omitted, functions use `getAdjustedNow()` which applies the server time offset

This is NOT a React hook — it's a pure function module. No `use` prefix, no React dependency. It's consumed via direct import by:
- `components/drawDayBanner.tsx` (Epic 5) — calls `isDrawDay()`, `isResultsWindow()` on foreground
- `features/results/useDraws.ts` (Story 3.5) — uses `getStaleTime()` for TanStack Query
- `supabase/functions/fetchDrawResults/` (Story 3.3) — uses `isResultsWindow()` for early exit
- `features/results/components/pulsingPlaceholder.tsx` (Story 3.6) — uses `isDrawDay()` + `isResultStale()`

### ServerTimeOffset Pattern

The `serverTimeOffset` corrects for device clocks that are wrong. The sync layer (auth provider or any Supabase response handler) computes the offset:

```typescript
// On receiving a Supabase response with a Date header:
const serverTime = new Date(response.headers.get('date')).getTime();
const deviceTime = Date.now();
const offset = serverTime - deviceTime;
setServerTimeOffset(offset);
```

The offset is stored in module-level state (not Zustand, not AsyncStorage) because:
- It's volatile — recalculated on every server response
- It's consumed by pure functions, not React components
- It defaults to 0 (trust device clock) when offline or before first server contact

For persistence across app restarts, the auth provider can store the last known offset in Zustand's UI store and restore it on hydration. This is wired in a future story — for now, the module just needs `setServerTimeOffset()` and `getServerTimeOffset()`.

### Existing Code Context

**`lib/types.ts`** — `DrawResult` has a `date` field (ISO 8601 string like "2026-03-17"). `isResultStale()` accepts this format.

**`lib/result.ts`** — Available if needed, but draw schedule functions are unlikely to fail in a way that warrants `Result<T, E>`. These are deterministic time calculations. A simple return value is appropriate — no need to wrap in Result unless a function can genuinely fail.

**From Story 3.1 patterns:**
- Named exports (not default exports)
- Co-located tests with `.spec.ts` extension
- Pure TypeScript, zero platform dependencies
- `import type` for type-only imports

### File Locations

| File | Purpose |
|------|---------|
| `lib/drawSchedule.ts` | DrawScheduleService implementation (NEW) |
| `lib/drawSchedule.spec.ts` | Unit tests (NEW) |
| `lib/types.ts` | DrawResult.date field referenced by `isResultStale()` (EXISTS) |

### What This Story Does NOT Do

- Does NOT implement the draw-day banner UI (Epic 5, Story 5.1)
- Does NOT implement TanStack Query hooks that consume `getStaleTime()` (Story 3.5)
- Does NOT implement the Edge Function that calls `isResultsWindow()` (Story 3.3)
- Does NOT persist `serverTimeOffset` to storage (future auth/sync story)
- Does NOT fetch anything from Pais or Supabase — this is pure time logic
- Does NOT create any database tables or migrations
- Does NOT implement countdown timer display (Epic 5) — this module provides the data, UI is separate

### Architecture Compliance

- **DrawScheduleService as pure function module (AR12):** Not a class, not a hook. Exported functions consumed via direct import. Single source of truth for draw timing across client and Edge Functions.
- **camelCase file naming:** `drawSchedule.ts`, `drawSchedule.spec.ts` per architecture conventions.
- **Co-located tests:** `.spec.ts` file next to implementation per project structure pattern.
- **lib/ for shared code:** Lives in `lib/` because it's used by 3+ consumers: results feature, draw-day banner, Edge Functions, pulsing placeholder.
- **No React dependency:** Pure functions, importable anywhere. Not a hook despite being in `lib/`.
- **NFR16 compliance:** Device time + serverTimeOffset for reliable draw-day activation.

### Testing Approach

All tests must pass explicit `now` dates to ensure determinism. Never rely on the system clock.

**Date construction for tests:**
```typescript
// Tuesday March 17, 2026 at 15:00 Israel time (IST, UTC+2)
// = 13:00 UTC
const tuesdayAfternoon = new Date('2026-03-17T13:00:00Z');

// Saturday March 21, 2026 at 22:30 Israel time (IST, UTC+2)
// = 20:30 UTC
const saturdayResultsWindow = new Date('2026-03-21T20:30:00Z');
```

Note: Israel DST (IDT) starts late March 2026. Tests should include dates both before and after DST transition to verify `Intl.DateTimeFormat` handles it correctly.

### Consumers and Their Usage

| Consumer | Function Used | When |
|----------|--------------|------|
| `drawDayBanner.tsx` | `isDrawDay()`, `isResultsWindow()`, `getNextDrawTime()` | On app foreground, drives banner visibility and countdown text |
| `useDraws.ts` | `getStaleTime()` | TanStack Query `staleTime` for draw data caching |
| `pulsingPlaceholder.tsx` | `isDrawDay()`, `isResultStale()` | Determines whether to show pulsing placeholder on Results screen |
| `fetchDrawResults Edge Function` | `isResultsWindow()` | Early exit if not in draw window (cron fires every 15min) |
| `drawDayBanner.tsx` | `getNextDrawTime()` | Countdown calculation: `nextDraw - now` formatted as HH:MM |

### References

- [Source: epics.md#Story 3.2] — Full acceptance criteria from epic breakdown
- [Source: prd.md#FR37] — System activates Draw Day Mode at midnight on Tuesdays and Saturdays
- [Source: prd.md#FR38] — Warm gradient countdown banner across all screens
- [Source: prd.md#FR29] — Pulsing placeholder when results expected but not yet available
- [Source: prd.md#NFR16] — Draw-day mode activates reliably using device time with serverTimeOffset correction
- [Source: prd.md#NFR17] — Pais data pipeline poll interval <=15 minutes during expected result windows
- [Source: prd.md, Offline Mode] — DrawScheduleService staleTime controls TanStack Query cache freshness
- [Source: architecture.md#AR12] — DrawScheduleService in lib/drawSchedule.ts, pure function module
- [Source: architecture.md#DrawScheduleService] — Pure function module, single source of truth for draw timing
- [Source: architecture.md#Critical Path Dependencies] — Item 3: DrawScheduleService feeds draw-day mode, staleTime, pipeline scheduling
- [Source: architecture.md#TanStack Query Conventions] — `staleTime: getStaleTime()` from DrawScheduleService
- [Source: pais-api-spike.md#Next Draw Date + Jackpot] — `getNextLotteryDate.ashx?type=1` returns nextLottoryDate, displayDate, displayTime (22:45 typical)
- [Source: ux-design-specification.md#Draw Day] — Draw Day transforms the entire app, warm gradient banner, countdown
- [Source: lib/types.ts] — DrawResult.date field (ISO 8601)
- [Source: lib/result.ts] — Result<T, E> type (available if needed)

## Dev Agent Record

### Agent Model Used

### Debug Log References

### Completion Notes List

### File List
