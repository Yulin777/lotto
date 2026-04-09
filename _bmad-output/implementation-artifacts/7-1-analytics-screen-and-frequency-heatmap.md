# Story 7.1: Analytics Screen & Frequency Heatmap

Status: done

## Story

As a strategist,
I want to see which numbers are hot and cold on a color-coded grid,
So that I can make data-informed decisions about my sets.

## Acceptance Criteria

1. **AC1:** Supabase migration 005 creates `analytics_cache` table
2. **AC2:** Frequency heatmap displays 37 circles in 7-column grid, color-coded 5-step scale
3. **AC3:** Numbers render in Courier 600 inside circles
4. **AC4:** `features/analytics/useAnalytics.ts` TanStack Query hook with key ['analytics', statType, timeRange]
5. **AC5:** Time range selector: pill tabs (All Time, Last Year, Last 6 Months, Last 30 Days)
6. **AC6:** Default time range: All Time
7. **AC7:** Pro-only tabs (All Time, Last Year) show lock indicator — placeholder until Epic 9
8. **AC8:** Skeleton screen during loading
9. **AC9:** Tests: heatmap renders 37 circles, time range changes query, skeleton during loading

## Tasks / Subtasks

- [ ] Task 1: Create Supabase migration 005 (AC: #1)
- [ ] Task 2: Create useAnalytics hook (AC: #4)
- [ ] Task 3: Create frequency heatmap component (AC: #2, #3)
- [ ] Task 4: Create time range selector (AC: #5, #6, #7)
- [ ] Task 5: Create skeleton loading (AC: #8)
- [ ] Task 6: Replace analytics screen placeholder (AC: all)
- [ ] Task 7: Write tests (AC: #9)
- [ ] Task 8: Verify — tsc + jest pass

## Dev Notes

### Supabase Migration

`supabase/migrations/005_create_analytics_cache.sql`:
```sql
CREATE TABLE analytics_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stat_type TEXT NOT NULL,
  time_range TEXT NOT NULL,
  data JSONB NOT NULL,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (stat_type, time_range)
);

ALTER TABLE analytics_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read analytics" ON analytics_cache FOR SELECT USING (true);
CREATE POLICY "Service role writes analytics" ON analytics_cache FOR INSERT WITH CHECK (auth.role() = 'service_role');
CREATE POLICY "Service role updates analytics" ON analytics_cache FOR UPDATE USING (auth.role() = 'service_role');
```

### useAnalytics Hook

Pattern from `features/results/useDraws.ts`. Query key: `['analytics', statType, timeRange]`.

```typescript
export function useAnalytics(statType: string, timeRange: TimeRange) {
  return useQuery({
    queryKey: ['analytics', statType, timeRange],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('analytics_cache')
        .select('data, computed_at')
        .eq('stat_type', statType)
        .eq('time_range', timeRange)
        .single();
      if (error) throw error;
      return data;
    },
    staleTime: 1000 * 60 * 60, // 1 hour (precomputed, rarely changes)
  });
}
```

For now, since the Edge Function to precompute analytics doesn't exist yet (Story 7.4), the hook will return empty/error. The UI should handle this gracefully — compute client-side from draws data as a fallback.

**Client-side fallback**: Import `useDraws` and compute frequency from the draw data directly:
```typescript
function computeFrequencyFromDraws(draws: DrawResult[]): Map<number, number> {
  const freq = new Map<number, number>();
  for (const draw of draws) {
    for (const n of draw.numbers) {
      freq.set(n, (freq.get(n) ?? 0) + 1);
    }
  }
  return freq;
}
```

### Frequency Heatmap

Component: `features/analytics/components/frequencyHeatmap.tsx`

5-step color scale based on frequency percentile:
- Top 20% (hot): `#EF4444`
- 20-40%: `#F97316`
- 40-60%: `#EAB308`
- 60-80%: `#6366F1`
- Bottom 20% (cold): `#312E81`
- Zero appearances: textMuted color

37 circles in 7 columns (6 rows of 7, last row has 2). Each circle ~40px with 8px gap.

### Time Range Selector

Same pill pattern as setSizePicker.tsx. Four tabs:
- All Time (pro-only → lock icon)
- Last Year (pro-only → lock icon)
- Last 6 Months
- Last 30 Days

For now, all tabs work (no actual gating). Show a small lock icon (Lucide `Lock`) next to pro-only labels.

### Skeleton Loading

Reuse pulsingPlaceholder pattern from results screen. Show 37 grey circles pulsing while data loads.

### File Structure

```
features/analytics/
  analyticsScreen.tsx       — MODIFY (replace placeholder)
  useAnalytics.ts           — NEW
  index.ts                  — EXISTS
  components/
    frequencyHeatmap.tsx    — NEW
    heatmapCell.tsx         — NEW (memoized circle)
    timeRangeSelector.tsx   — NEW
    heatmapSkeleton.tsx     — NEW
  analyticsScreen.spec.tsx  — NEW
supabase/migrations/
  005_create_analytics_cache.sql — NEW
```
