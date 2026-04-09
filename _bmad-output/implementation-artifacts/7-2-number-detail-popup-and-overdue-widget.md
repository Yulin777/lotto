# Story 7.2: Number Detail Popup & Overdue Widget

Status: done

## Story

As a strategist,
I want to tap a number for details and see which numbers are overdue,
So that I can spot patterns and opportunities.

## Acceptance Criteria

1. **AC1:** Tooltip-style card popup appears near tapped number with arrow pointing to it
2. **AC2:** Popup shows: number (large), last 10 appearance dates in compact list, trend arrow (green up / red down / grey neutral)
3. **AC3:** Dismissible by tapping outside the popup
4. **AC4:** Overdue/sleeping numbers widget shows top 4 most overdue numbers below heatmap
5. **AC5:** Each overdue number shows Courier 600 circle + "X days since last drawn" text
6. **AC6:** Overdue data sourced from analytics_cache (stat_type: 'overdue') with client-side fallback
7. **AC7:** Tests: popup appears on tap, popup dismisses on outside tap, overdue widget renders 4 numbers

## Tasks / Subtasks

- [ ] Task 1: Create number detail popup component (AC: #1, #2, #3)
- [ ] Task 2: Create useOverdueData hook with client-side fallback (AC: #6)
- [ ] Task 3: Create overdue widget component (AC: #4, #5)
- [ ] Task 4: Wire popup into FrequencyHeatmap (AC: #1)
- [ ] Task 5: Add overdue widget to analytics screen (AC: #4)
- [ ] Task 6: Write tests (AC: #7)
- [ ] Task 7: Verify — tsc + jest pass

## Dev Notes

### Number Detail Popup

Component: `features/analytics/components/numberDetailPopup.tsx`

Modal-like overlay positioned near the tapped cell. Use `measure()` or layout callback to position the popup.

Content:
- Number in large Courier 600
- Last 10 draw dates where this number appeared (from draws data)
- Trend arrow: compare frequency in recent 20 draws vs previous 20. Green up if higher, red down if lower, grey neutral.

### Overdue Widget

Component: `features/analytics/components/overdueWidget.tsx`

Compute overdue = draws since last appearance for each number. Sort descending, take top 4.

Client-side fallback from draws data (same pattern as frequency).

### File Structure

```
features/analytics/
  components/
    numberDetailPopup.tsx   — NEW
    overdueWidget.tsx       — NEW
  useOverdueData.ts         — NEW
  analyticsScreen.tsx       — MODIFY (add popup + widget)
  analyticsScreen.spec.tsx  — MODIFY (add tests)
  index.ts                  — MODIFY (add exports)
```
