# Story 7.3: Distribution Charts & Match History

Status: done

## Story

As a strategist,
I want to see distribution patterns and my personal match performance,
So that I can understand historical trends and track my improvement.

## Acceptance Criteria

1. **AC1:** Odd/even distribution chart shows historical split
2. **AC2:** Sum distribution chart with golden zone (100-130) highlighted, labeled "Statistical sweet spot"
3. **AC3:** Personal match history graph showing match rates over time
4. **AC4:** Match history computed client-side from matches table via TanStack Query
5. **AC5:** Match history section only appears if user has revealed matches
6. **AC6:** Tests: charts render, match history hidden when no matches

## Tasks / Subtasks

- [ ] Task 1: Create odd/even distribution chart component (AC: #1)
- [ ] Task 2: Create sum distribution chart component (AC: #2)
- [ ] Task 3: Create useMatchHistory hook (AC: #4)
- [ ] Task 4: Create match history chart component (AC: #3, #5)
- [ ] Task 5: Add charts to analytics screen (AC: all)
- [ ] Task 6: Write tests (AC: #6)
- [ ] Task 7: Verify — tsc + jest pass

## Dev Notes

### Chart Implementation Decision

No external chart library — implement with custom Views for MVP. Simple bar charts using View height/width proportions. This avoids dependency bloat and native module issues.

### Odd/Even Distribution Chart

Component: `features/analytics/components/oddEvenChart.tsx`

Compute odd/even ratio from draws, display as horizontal stacked bar. Show percentage labels.

### Sum Distribution Chart

Component: `features/analytics/components/sumDistributionChart.tsx`

Histogram of draw sums. Bars for sum ranges (buckets of 10: 60-70, 70-80, ..., 170-180). Golden zone (100-130) gets subtle gold background highlight.

### Match History

Hook: `features/analytics/useMatchHistory.ts`
Component: `features/analytics/components/matchHistoryChart.tsx`

Query matches table via Supabase. Compute match rate per draw. Show as simple bar/dot chart.

### File Structure

```
features/analytics/
  components/
    oddEvenChart.tsx          — NEW
    sumDistributionChart.tsx   — NEW
    matchHistoryChart.tsx      — NEW
  useMatchHistory.ts           — NEW
  analyticsScreen.tsx          — MODIFY
  analyticsScreen.spec.tsx     — MODIFY
  index.ts                     — MODIFY
```
