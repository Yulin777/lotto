# Story 5.1: Draw Day Mode Activation & Banner

Status: done

## Story

As a user,
I want the app to feel different on draw days with a warm gradient banner and countdown,
So that I feel the excitement of an upcoming draw.

## Acceptance Criteria

1. **AC1:** On draw days (Tue/Sat per isDrawDay()), a warm gradient banner appears at the top of every tab
2. **AC2:** Banner uses gradient: linear-gradient(135deg, #DC2626 0%, #F59E0B 100%) at moderate opacity
3. **AC3:** Banner shows countdown: "Draw in 14h 35m" (>1h), "Draw in 45m" (<1h), "Draw in 4m" (<5m)
4. **AC4:** During results window (22:00-23:30): "Draw happening now..."
5. **AC5:** After results arrive: "Results are in -- reveal your sets" (if sets), "Results are in -- check the winning numbers" (if no sets)
6. **AC6:** Non-draw day: banner hidden
7. **AC7:** Banner rendered in app/(tabs)/_layout.tsx via components/drawDayBanner.tsx
8. **AC8:** Draw day state recalculates on app foreground via AppState listener
9. **AC9:** If Reduce Motion: banner appears/disappears instantly (no entrance/exit transition)
10. **AC10:** Tests verify: banner visible/hidden, countdown text, phase text

## Tasks / Subtasks

- [ ] Task 1: Create useDrawDayState hook
- [ ] Task 2: Create DrawDayBanner component
- [ ] Task 3: Integrate into tab layout
- [ ] Task 4: Write tests
- [ ] Task 5: Verify -- tsc + jest

## Dev Notes

### DrawDayState

```typescript
type DrawDayPhase = 'inactive' | 'countdown' | 'resultsWindow' | 'resultsReady';
```

### File Locations

| File | Purpose |
|------|---------|
| `features/drawDay/useDrawDayState.ts` | Hook: phase + countdown text (NEW) |
| `features/drawDay/components/drawDayBanner.tsx` | Banner component (NEW) |
| `features/drawDay/components/drawDayBanner.spec.tsx` | Tests (NEW) |
| `app/(tabs)/_layout.tsx` | Add banner above tabs (MODIFY) |

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6
