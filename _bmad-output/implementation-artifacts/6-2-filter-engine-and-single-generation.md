# Story 6.2: Filter Engine & Single Generation

Status: done

## Story

As a strategist,
I want to generate a set using my configured filters,
So that my numbers reflect my data-driven strategy.

## Acceptance Criteria

1. **AC1:** `features/sets/filterEngine.ts` processes FilterConfig + DrawResult[] and generates a set of N numbers (matching set size) + 1 Strong Number
2. **AC2:** Filter engine accepts historical draw data as input (DrawResult[]). Does NOT fetch from Supabase directly.
3. **AC3:** Filter engine applies each active filter as a constraint/weight on number selection:
   - Frequency Bias: weights numbers by historical appearance count
   - Overdue Priority: boosts numbers not drawn recently (with configurable intensity)
   - Pair Synergy: includes historically co-occurring pairs
   - Odd/Even Balance: enforces ratio constraint
   - High/Low Balance: enforces 1-18 / 19-37 split
   - Sum Zone: ensures sum of selected numbers falls within range
   - Prime Bias: weights prime numbers higher
4. **AC4:** Generation completes in <2s
5. **AC5:** During generation: star counter pulses animation
6. **AC6:** Result numbers appear in preview grid within the dark modal with staggered animation (50ms per number)
7. **AC7:** User can "Save" (exits modal, saves set with source=smart_pick + filterConfig), "Regenerate" (new set, same filters), or X (discard, close)
8. **AC8:** Saved set appears in My Sets with purple left accent stripe + "Guru" badge + star count
9. **AC9:** filterEngine returns `Result<FilteredSet, FilterError>` — never throws
10. **AC10:** filterEngine.spec.ts verifies: Frequency hot bias produces sets biased toward frequent numbers, Overdue includes longest-absent numbers, Odd/Even 3:3 produces exactly 3 odd + 3 even for 6-number sets, Sum Zone produces in-range sums, Prime Bias produces more primes than random baseline, combined filters produce best-effort (no deadlock), generation respects set size, returns Result type
11. **AC11:** If Reduce Motion enabled: numbers appear instantly (no stagger), no pulse animation
12. **AC12:** "Generate" and "Generate 20" buttons appear at bottom of modal. Generate 20 is disabled (Story 6.3).

## Tasks / Subtasks

- [ ] Task 1: Create filterEngine.ts (AC: #1, #2, #3, #9)
  - [ ] 1.1 Define FilteredSet type and FilterError type
  - [ ] 1.2 Implement weighted number selection algorithm
  - [ ] 1.3 Implement each filter: frequency, overdue, pairSynergy, oddEven, highLow, sumZone, primeBias
  - [ ] 1.4 Return Result<FilteredSet, FilterError>
- [ ] Task 2: Write filterEngine.spec.ts (AC: #10)
  - [ ] 2.1 Test each filter individually with seeded/deterministic draws
  - [ ] 2.2 Test combined filters
  - [ ] 2.3 Test edge cases (empty draws, no active filters, conflicting constraints)
- [ ] Task 3: Add Generate + Regenerate UI to modal (AC: #5, #6, #7, #11, #12)
  - [ ] 3.1 Add Generate and Generate 20 buttons at bottom of guruPick modal
  - [ ] 3.2 Create number preview grid inside modal (reuse number cell style)
  - [ ] 3.3 Wire Generate to filterEngine, show staggered results
  - [ ] 3.4 Wire Save button (exits modal, adds to setStore with source=smart_pick)
  - [ ] 3.5 Wire Regenerate button
  - [ ] 3.6 Pulse animation on star counter during generation
- [ ] Task 4: Add Guru badge + purple stripe to set cards (AC: #8)
  - [ ] 4.1 Modify setCard.tsx to show purple left border + "Guru" badge when source=smart_pick
- [ ] Task 5: Verify — tsc + jest pass

## Dev Notes

### FilteredSet and FilterError Types

Add to `features/sets/types.ts`:

```typescript
export interface FilteredSet {
  numbers: number[];       // sorted ascending, length = setSize
  strongNumber: number;    // 1-7
  appliedFilters: number;  // count of active filters used
}

export type FilterError =
  | { code: 'NO_DRAWS'; message: string }
  | { code: 'GENERATION_FAILED'; message: string };
```

### Filter Engine Architecture

```typescript
// features/sets/filterEngine.ts
import { Result, ok, err } from '../../lib/result';
import type { DrawResult } from '../../lib/types';
import type { FilterConfig, FilteredSet, FilterError } from './types';
import { getActiveFilterCount } from './types';

type ValidSetSize = 6 | 8 | 10 | 12;

export function generateFilteredSet(
  config: FilterConfig,
  setSize: ValidSetSize,
  draws: DrawResult[],
): Result<FilteredSet, FilterError> { ... }
```

**Algorithm approach — weighted random selection:**

1. Build a weight array for numbers 1-37 (start all at 1.0)
2. Apply each active filter to adjust weights:
   - **Frequency Bias**: Count appearances in draws. If bias > 0 (hot), multiply weight by (count / avgCount) * bias. If bias < 0 (cold), invert.
   - **Overdue Priority**: Calculate draws since last appearance. Multiply weight by (1 + overdueFactor * intensity).
   - **Pair Synergy**: Find co-occurrence matrix. After initial selection, boost weights of numbers that pair with already-selected numbers.
   - **Prime Bias**: Multiply prime number weights by a boost factor (e.g., 2x).
3. Select numbers via weighted random sampling (no replacement)
4. Apply hard constraints as post-filters:
   - **Odd/Even**: If ratio specified, enforce exact count. Retry selection if needed (max 100 attempts, then best-effort).
   - **High/Low**: Same approach as Odd/Even.
   - **Sum Zone**: Check if sum falls in range. If not, retry (max 100 attempts, then best-effort).
5. Sort numbers ascending
6. Generate Strong Number (1-7, random — no filter applies to Strong)
7. Return `ok({ numbers, strongNumber, appliedFilters: getActiveFilterCount(config) })`

If `draws.length === 0` and any filter that needs draws is active, return `err({ code: 'NO_DRAWS', message: 'Historical draw data required for filters' })`.

If no filters are active, behave like Quick Pick (pure random).

### Seeded Random for Tests

The filter engine should accept an optional `random` parameter (defaults to `Math.random`) so tests can use a seeded PRNG:

```typescript
export function generateFilteredSet(
  config: FilterConfig,
  setSize: ValidSetSize,
  draws: DrawResult[],
  random: () => number = Math.random,
): Result<FilteredSet, FilterError>
```

Simple seeded PRNG for tests:
```typescript
function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32;
    return s / 2 ** 32;
  };
}
```

### Modal UI Changes

Add to the bottom of guruPick.tsx (after ScrollView, before SafeAreaView close):

```tsx
{/* Bottom Bar */}
<View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 8 }}>
  {/* Preview grid - shown after generation */}
  {generatedSet && (
    <View style={{ ... preview numbers ... }}>
      {/* Animated number circles */}
    </View>
  )}

  {/* Action buttons */}
  <View style={{ flexDirection: 'row', gap: 8 }}>
    {generatedSet ? (
      <>
        <Pressable onPress={handleRegenerate} style={{ flex: 1, ... }}>
          <Text>Regenerate</Text>
        </Pressable>
        <Pressable onPress={handleSave} style={{ flex: 1, ... }}>
          <Text>Save</Text>
        </Pressable>
      </>
    ) : (
      <>
        <Pressable onPress={handleGenerate} disabled={activeCount === 0} style={{ flex: 1, ... }}>
          <Text>Generate</Text>
        </Pressable>
        <Pressable disabled style={{ flex: 1, opacity: 0.5, ... }}>
          <Text>Generate 20</Text>
        </Pressable>
      </>
    )}
  </View>
</View>
```

Button styles:
- Generate: purple fill `#7C3AED`, white text, disabled when 0 filters active
- Generate 20: same style but disabled (opacity 0.5), Story 6.3
- Save: purple fill
- Regenerate: outline style (border `#7C3AED`)

### Number Preview in Modal

After generation, show the numbers in a horizontal row of circles:
- Circle: 34px, borderRadius 17, backgroundColor `#7C3AED`
- Number text: white, Courier 600, fontSize 14
- Strong Number: gold background `#F59E0B`
- Stagger animation: each number fades in with 50ms delay (use setTimeout chain like quickPick pattern)
- If Reduce Motion: show all at once

### Guru Badge on Set Cards

In `features/sets/components/setCard.tsx`, when `set.source === 'smart_pick'`:
- Add a 3px purple left border (`borderLeftWidth: 3, borderLeftColor: '#7C3AED'`)
- Show "Guru" badge text near the top (small purple pill)
- Show star count from `getActiveFilterCount` if `filterConfig` is available

### Existing Patterns to Follow

- **`quickPick.ts`**: Same function signature pattern (returns Result type)
- **`lib/matchEngine.ts`**: Result type usage, pure function with draw data input
- **`buildScreen.tsx`**: Staggered animation pattern for Quick Pick (setTimeout chain)
- **`revealCard.tsx`**: Animated number display pattern

### Previous Story Learnings

- Use `type SharedValue` import from react-native-reanimated
- Haptics in try/catch
- Extract animated children as memoized components
- Inline styles for forced dark modal

### References

- [Source: epics.md#Story 6.2] — full AC spec
- [Source: architecture.md#Feature Module Structure] — filterEngine.ts location
- [Source: architecture.md#Error Handling] — Result type, never throw

## Dev Agent Record

### Agent Model Used

### Debug Log References

### Completion Notes List

### File List
