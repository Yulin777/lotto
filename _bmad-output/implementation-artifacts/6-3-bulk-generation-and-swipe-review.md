# Story 6.3: Bulk Generation & Swipe Review

Status: done

## Story

As a power user,
I want to generate 20 sets at once and quickly save the ones I like,
So that I can explore many strategy variations efficiently.

## Acceptance Criteria

1. **AC1:** `filterEngine.generateBulk(config, count, draws)` generates up to 20 unique sets, completing in <5s
2. **AC2:** If fewer than 20 unique sets can be generated (restrictive filters), generate as many as possible and show actual count
3. **AC3:** Bulk review screen at `app/modal/bulkReview.tsx` opens with "Review Generated Sets" header + instruction hint
4. **AC4:** Bulk review uses forced dark theme (`#08080E`) consistent with Guru Pick modal
5. **AC5:** Each set card shows numbers in Courier 600 circles, star count, set index (1/20)
6. **AC6:** Swipe right = save (green background, haptic success). Swipe left = dismiss (red background, no haptic)
7. **AC7:** Swipe gestures use react-native-gesture-handler
8. **AC8:** Saved sets go to setStore with source=smart_pick + filterConfig
9. **AC9:** Counter: "Saved: X / Remaining: Y"
10. **AC10:** When all cards reviewed, navigate back to Build screen
11. **AC11:** If Reduce Motion enabled: cards move instantly on swipe
12. **AC12:** Tests verify: correct card count rendered, swipe callbacks fire, counter updates
13. **AC13:** "Generate 20" button in guruPick modal becomes active (currently disabled)
14. **AC14:** Save gate placeholder: `canSaveSet: true` stub (Epic 9 wires real entitlements)

## Tasks / Subtasks

- [ ] Task 1: Add generateBulk to filterEngine (AC: #1, #2)
  - [ ] 1.1 Implement `generateBulk(config, count, draws, random?)` returning `Result<FilteredSet[], FilterError>`
  - [ ] 1.2 Deduplication: skip sets with identical number arrays
  - [ ] 1.3 Write tests for generateBulk
- [ ] Task 2: Create bulk review screen (AC: #3, #4, #5, #9, #10)
  - [ ] 2.1 Create `app/modal/bulkReview.tsx` with forced dark theme
  - [ ] 2.2 Counter component showing saved/remaining
  - [ ] 2.3 Navigate back when all cards reviewed
- [ ] Task 3: Create swipeable set card (AC: #6, #7, #11)
  - [ ] 3.1 `features/sets/components/swipeCard.tsx` with gesture handler
  - [ ] 3.2 Green/red background reveal on swipe
  - [ ] 3.3 Haptic on save, none on dismiss
  - [ ] 3.4 Reduce motion support
- [ ] Task 4: Wire Generate 20 button (AC: #13)
  - [ ] 4.1 Enable Generate 20 in guruPick modal
  - [ ] 4.2 Generate bulk sets and navigate to bulkReview
- [ ] Task 5: Write tests (AC: #12)
  - [ ] 5.1 `bulkReview.spec.tsx` — card count, save/dismiss callbacks, counter
- [ ] Task 6: Verify — tsc + jest pass

## Dev Notes

### generateBulk

Add to `features/sets/filterEngine.ts`:

```typescript
export function generateBulk(
  config: FilterConfig,
  count: number,
  draws: DrawResult[],
  random: () => number = Math.random,
): Result<FilteredSet[], FilterError> {
  const sets: FilteredSet[] = [];
  const seen = new Set<string>();
  const maxAttempts = count * 5; // allow extra attempts for dedup

  for (let i = 0; i < maxAttempts && sets.length < count; i++) {
    const result = generateFilteredSet(config, 6, draws, random);
    if (!result.ok) return err(result.error);
    const key = result.data.numbers.join(',');
    if (!seen.has(key)) {
      seen.add(key);
      sets.push(result.data);
    }
  }

  return ok(sets);
}
```

### Bulk Review Screen

`app/modal/bulkReview.tsx` — new file, registered as a modal route.

Need to add to `app/modal/_layout.tsx` if not auto-discovered by Expo Router.

Pass generated sets to the bulk review screen via a temporary Zustand store or params. Simplest approach: store the generated sets in a module-level variable or a small Zustand store (no persistence needed).

```typescript
// features/sets/bulkStore.ts (temporary, no persistence)
import { create } from 'zustand';
import type { FilteredSet } from './types';
import type { FilterConfig } from './types';

interface BulkState {
  sets: FilteredSet[];
  filterConfig: FilterConfig | null;
  setSets: (sets: FilteredSet[], config: FilterConfig) => void;
  clear: () => void;
}

export const useBulkStore = create<BulkState>()((set) => ({
  sets: [],
  filterConfig: null,
  setSets: (sets, config) => set({ sets, filterConfig: config }),
  clear: () => set({ sets: [], filterConfig: null }),
}));
```

### SwipeCard Component

Use `react-native-gesture-handler` `Gesture.Pan()` with `GestureDetector`:

```typescript
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, runOnJS } from 'react-native-reanimated';
```

Swipe threshold: 80px. On swipe past threshold, animate card off-screen and call save/dismiss callback.

Background colors revealed during swipe:
- Swiping right: green `#22C55E` background
- Swiping left: red `#DC2626` background

### Navigation Flow

1. User taps "Generate 20" in guruPick modal
2. `generateBulk(config, 20, draws)` runs
3. Store results in `useBulkStore`
4. `router.push('/modal/bulkReview')`
5. bulkReview reads from `useBulkStore`
6. When all cards reviewed, `router.back()` twice (or `router.replace`) to go back to Build

### Existing Patterns

- `react-native-gesture-handler` already installed (in package.json)
- `react-native-reanimated` animations for swipe — same patterns as revealCard
- Forced dark theme — same as guruPick modal
- Number circles — match setCard.tsx or guruPick preview style

### References

- [Source: epics.md#Story 6.3] — full AC spec
