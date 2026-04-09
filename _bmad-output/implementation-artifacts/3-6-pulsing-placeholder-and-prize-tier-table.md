# Story 3.6: Pulsing Placeholder & Prize Tier Table

Status: done

## Story

As a user,
I want to see a clear indicator when results are pending and a reference for prize tiers,
So that I know results are coming and can understand the prize structure.

## Acceptance Criteria

1. **AC1:** Given it's draw day and results haven't arrived yet (`isDrawDay() === true` and latest draw is stale per `isResultStale()`), pulsing placeholder circles are displayed: 6 grey animated circles + 1 gold animated circle + "Results coming soon" text
2. **AC2:** Placeholder uses Reanimated `withRepeat` + `withTiming` for pulsing opacity animation (~1.5s cycle)
3. **AC3:** If Reduce Motion is enabled (`useReducedMotion()` returns `true`), placeholder shows static grey/gold circles with "Results coming soon" text (no animation)
4. **AC4:** Draw results are displayed normally when available (no placeholder)
5. **AC5:** A static prize tier reference table is available below results, expandable/collapsible
6. **AC6:** Table shows 8 tiers: 6+Strong, 6, 5+Strong, 5, 4+Strong, 4, 3+Strong, 3 with typical prize ranges
7. **AC7:** Prize tier table is clearly labeled as reference/educational (sourced from Pais public data)
8. **AC8:** `pulsingPlaceholder.spec.tsx` verifies: pulsing shown when draw day + stale, static when reduce motion, hidden when results available
9. **AC9:** `prizeTierTable.spec.tsx` verifies: renders all 8 tiers, expand/collapse toggles content visibility

## Tasks / Subtasks

- [ ] Task 1: Create PulsingPlaceholder component (AC: #1, #2, #3)
  - [ ] 1.1 Create `features/results/components/pulsingPlaceholder.tsx`
  - [ ] 1.2 Render 6 grey circles (34px, same layout as DrawCard's ResultBall) + 1 gold circle with separator
  - [ ] 1.3 Add "Results coming soon" text below circles
  - [ ] 1.4 Animate opacity with Reanimated `useSharedValue` + `withRepeat(withTiming(...))`, ~1.5s cycle, 0.3→1.0 opacity range
  - [ ] 1.5 When `useReducedMotion()` is true, render static circles at full opacity (no `useAnimatedStyle`)
  - [ ] 1.6 Wrap circles in `Animated.View` with animated opacity style
  - [ ] 1.7 Accept `testID` prop; default testID `"pulsing-placeholder"`

- [ ] Task 2: Create PrizeTierTable component (AC: #5, #6, #7)
  - [ ] 2.1 Create `features/results/components/prizeTierTable.tsx`
  - [ ] 2.2 Implement collapsible header with chevron icon (lucide-react-native `ChevronDown`/`ChevronUp`) and "Prize Tiers" label
  - [ ] 2.3 Collapsed by default (`useState(false)`)
  - [ ] 2.4 When expanded, render 8 rows: tier name + typical prize range
  - [ ] 2.5 Add footer text: "Reference only. Actual prizes vary by draw. Source: Pais.co.il"
  - [ ] 2.6 Style: surface card background, same border/shadow as DrawCard

- [ ] Task 3: Integrate into ResultsScreen (AC: #1, #4, #5)
  - [ ] 3.1 Import `isDrawDay`, `isResultStale` from `@/lib/drawSchedule`
  - [ ] 3.2 In `ListHeader`, show `PulsingPlaceholder` instead of latest draw when: `isDrawDay() && latestDraw && isResultStale(latestDraw.date)`
  - [ ] 3.3 Also show placeholder when: `isDrawDay() && !latestDraw` (no draws at all)
  - [ ] 3.4 Add `PrizeTierTable` as `ListFooterComponent` on FlashList (only when not loading)

- [ ] Task 4: Write tests (AC: #8, #9)
  - [ ] 4.1 Create `features/results/components/pulsingPlaceholder.spec.tsx`
  - [ ] 4.2 Test: renders 7 circles (6 regular + 1 gold) and "Results coming soon" text
  - [ ] 4.3 Test: when reduce motion enabled, no animated style applied (static render)
  - [ ] 4.4 Create `features/results/components/prizeTierTable.spec.tsx`
  - [ ] 4.5 Test: renders header with "Prize Tiers" text
  - [ ] 4.6 Test: content hidden by default, visible after pressing header
  - [ ] 4.7 Test: all 8 tier rows rendered when expanded

- [ ] Task 5: Verify (AC: all)
  - [ ] 5.1 `npx tsc --noEmit` — clean
  - [ ] 5.2 `npx jest` — all tests pass
  - [ ] 5.3 Verify no regressions in existing tests

## Dev Notes

### PulsingPlaceholder Component Pattern

Follow the established Reanimated pattern from `features/sets/components/numberCell.tsx`:

```typescript
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';

// In component:
const reduceMotion = useReducedMotion();
const opacity = useSharedValue(0.3);

useEffect(() => {
  if (!reduceMotion) {
    opacity.value = withRepeat(
      withTiming(1, { duration: 750 }),
      -1,   // infinite
      true,  // reverse
    );
  }
}, [reduceMotion]);

const animatedStyle = useAnimatedStyle(() => ({
  opacity: opacity.value,
}));
```

If `reduceMotion` is true, skip animation entirely — render plain `View` with full opacity. Do NOT wrap in `Animated.View` unnecessarily.

### Circle Layout — Reuse DrawCard Visual Pattern

Match the exact circle layout from `features/results/components/drawCard.tsx` `ResultBall`:
- 34px diameter, borderRadius 17
- Regular circles: grey background (`#9CA3AF`)
- Strong circle: gold background (`C.strong` / `C.strongDark`)
- 6px gap between circles, 8px separator before strong number
- Courier 600 font — but show "?" instead of numbers

### Prize Tier Data (Static — No API Fetch)

Hardcode the standard Lotto prize tiers. This is publicly available reference data from Pais:

```typescript
const PRIZE_TIERS = [
  { tier: '6 + Strong', prize: 'Jackpot (varies)' },
  { tier: '6', prize: '~₪100,000' },
  { tier: '5 + Strong', prize: '~₪5,000' },
  { tier: '5', prize: '~₪200' },
  { tier: '4 + Strong', prize: '~₪200' },
  { tier: '4', prize: '~₪50' },
  { tier: '3 + Strong', prize: '~₪50' },
  { tier: '3', prize: '~₪10' },
] as const;
```

These are approximate typical values. Actual amounts vary per draw.

### Integration Into ResultsScreen

The placeholder replaces the "Latest Draw" section in `resultsScreen.tsx` `ListHeader`. Current logic (line 59):

```typescript
) : headerData.latestDraw ? (
  <View>
    <Text>Latest Draw</Text>
    <DrawCard draw={headerData.latestDraw} />
    ...
```

Add a condition before this:

```typescript
const showPlaceholder = headerData.isDrawDay && (
  !headerData.latestDraw || headerData.isStale
);
```

Where `isDrawDay` and `isStale` are computed in `headerData` useMemo:

```typescript
const headerData = useMemo(() => ({
  ...existing,
  isDrawDay: isDrawDay(),
  isStale: latestDraw ? isResultStale(latestDraw.date) : false,
}), [...existing, latestDraw]);
```

PrizeTierTable goes as `ListFooterComponent` on the FlashList.

### Collapsible Pattern

Simple `useState(false)` toggle with `Pressable` header. No Reanimated needed for the collapse — just conditional rendering:

```typescript
const [expanded, setExpanded] = useState(false);
return (
  <View>
    <Pressable onPress={() => setExpanded(e => !e)} testID="prize-tier-header">
      <Text>Prize Tiers</Text>
      {expanded ? <ChevronUp /> : <ChevronDown />}
    </Pressable>
    {expanded && (
      <View testID="prize-tier-content">
        {PRIZE_TIERS.map(...)}
        <Text>Reference only...</Text>
      </View>
    )}
  </View>
);
```

### Testing — Mock Patterns

**PulsingPlaceholder tests:** Reanimated is already mocked globally in `jest.setup.js`. `useReducedMotion` returns `false` by default. To test reduce-motion path:

```typescript
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated/mock');
  return { ...actual, useReducedMotion: () => true };
});
```

**PrizeTierTable tests:** Simple render + fireEvent.press tests, no special mocks needed.

**Do NOT mock `isDrawDay`/`isResultStale` in component tests.** Instead, test the component in isolation with props. The ResultsScreen integration logic (when to show placeholder vs draw) is already covered by resultsScreen.spec.tsx — add a test there if needed.

### Existing Code Context

- **`features/results/resultsScreen.tsx`** — FlashList with ListHeader, uses `useDraws()` and `useJackpot()`. Modify ListHeader and add ListFooterComponent.
- **`features/results/components/drawCard.tsx`** — ResultBall visual reference (34px circles, Courier 600).
- **`features/sets/components/numberCell.tsx`** — Reanimated + `useReducedMotion()` pattern reference.
- **`lib/drawSchedule.ts`** — `isDrawDay()`, `isResultStale(drawDate)` functions to import.
- **`constants/Colors.ts`** — `C.strong`, `C.strongDark`, `C.miss` (#9CA3AF for grey).
- **`jest.setup.js`** — Reanimated mock already configured.
- **lucide-react-native** — Already installed. Use `ChevronDown`, `ChevronUp` icons.

### File Locations

| File | Purpose |
|------|---------|
| `features/results/components/pulsingPlaceholder.tsx` | Pulsing circles placeholder (NEW) |
| `features/results/components/prizeTierTable.tsx` | Collapsible prize tier reference (NEW) |
| `features/results/components/pulsingPlaceholder.spec.tsx` | Placeholder tests (NEW) |
| `features/results/components/prizeTierTable.spec.tsx` | Prize tier tests (NEW) |
| `features/results/resultsScreen.tsx` | Integration (MODIFY) |

### What This Story Does NOT Do

- Does NOT fetch prize tier data from API (static reference only)
- Does NOT implement Results Drop animation (Epic 5, Story 5.3)
- Does NOT implement draw-day banner (Epic 5, Story 5.1)
- Does NOT animate the collapse/expand of prize tier table
- Does NOT implement match highlighting on draw cards (Epic 4)

### References

- [Source: epics.md#Story 3.6] — Acceptance criteria and BDD scenarios
- [Source: prd.md#FR29] — Pulsing placeholder when results expected
- [Source: prd.md#FR31] — Static prize tier reference table
- [Source: ux-design-specification.md#Loading States] — Pulsing placeholder pattern
- [Source: ux-design-specification.md#Component Strategy] — pulsingPlaceholder P1, prizeTierTable P2
- [Source: features/sets/components/numberCell.tsx] — Reanimated + useReducedMotion pattern
- [Source: features/results/components/drawCard.tsx] — ResultBall circle visual reference
- [Source: lib/drawSchedule.ts] — isDrawDay(), isResultStale() functions

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6

### Debug Log References

### Completion Notes List

### File List
