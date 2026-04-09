# Story 7.4: Precompute Analytics Edge Function & Depth Gating

Status: done

## Story

As a system,
I want analytics precomputed server-side after each draw,
So that the client gets fast, pre-calculated statistics.

## Acceptance Criteria

1. **AC1:** precomputeAnalytics Edge Function computes from draws table (not Pais Statistics.ashx)
2. **AC2:** Recomputes analytics_cache for all stat types (frequency, overdue, odd_even, sum_distribution) across all time ranges
3. **AC3:** Upserts analytics_cache rows (ON CONFLICT → UPDATE) for idempotency
4. **AC4:** fetchDrawResults Edge Function updated to invoke precomputeAnalytics on successful draw insert
5. **AC5:** Pro-gated analytics content (All Time, Last Year tabs) shows blur + gradient border + lock icon
6. **AC6:** Tapping locked content navigates to upgrade modal
7. **AC7:** Gating reads from useEntitlements (placeholder behavior for now)
8. **AC8:** Tests for Edge Function computation and gating UI

## Tasks / Subtasks

- [ ] Task 1: Create precomputeAnalytics Edge Function (AC: #1, #2, #3)
- [ ] Task 2: Update fetchDrawResults to chain precomputeAnalytics (AC: #4)
- [ ] Task 3: Create ProGate wrapper component (AC: #5, #6, #7)
- [ ] Task 4: Apply gating to analytics screen pro-only content (AC: #5)
- [ ] Task 5: Write tests (AC: #8)
- [ ] Task 6: Verify — tsc + jest pass

## Dev Notes

### Edge Function

`supabase/functions/precompute-analytics/index.ts`

Computes all stat types from draws table. Uses same pure functions from lib/ (computeFrequencies, computeOverdue, etc.).

### ProGate Component

`components/proGate.tsx` — Shared wrapper that blurs children and shows lock + gradient border when user is not Pro. Reads from useEntitlements (placeholder: always returns free tier for now).

### File Structure

```
supabase/functions/precompute-analytics/
  index.ts                    — NEW
supabase/functions/fetch-draw-results/
  index.ts                    — MODIFY (chain precompute)
components/
  proGate.tsx                 — NEW
features/analytics/
  analyticsScreen.tsx         — MODIFY (wrap pro content in ProGate)
  analyticsScreen.spec.tsx    — MODIFY (add gating tests)
```
