# Story 2.3: Quick Pick Generation

Status: review

## Story

As a casual user,
I want to generate a random set with one tap,
So that I can play without having to choose numbers myself.

## Acceptance Criteria

1. **AC1:** Tapping Quick Pick generates N random numbers (matching current set size, range 1-37, no duplicates, sorted ascending) + 1 random Strong Number (1-7)
2. **AC2:** Numbers animate onto grid with staggered timing (50ms per number) using spring physics
3. **AC3:** Haptic light fires per number during animation
4. **AC4:** Any previous selection is replaced (Quick Pick always generates fresh)
5. **AC5:** Save button activates after generation (isComplete becomes true)
6. **AC6:** Quick Pick is free and unlimited (no gating)
7. **AC7:** If Reduce Motion is enabled, numbers appear instantly without stagger animation
8. **AC8:** Generation logic lives in `features/sets/quickPick.ts` as a pure function returning `Result<QuickPickResult, Error>`
9. **AC9:** `quickPick.spec.ts` verifies: generates correct count matching set size, numbers in range 1-37, no duplicates, sorted ascending, strong number in range 1-7, returns Result type
10. **AC10:** First-visit prompt: "Tap Quick Pick to generate your first set" with arrow/highlight toward Quick Pick button
11. **AC11:** Prompt dismisses after first Quick Pick tap and never shows again (tracked in Zustand UI store via `hasSeenQuickPickPrompt`)

## Tasks / Subtasks

- [ ] Task 1: Create quickPick pure function (AC: #1, #8)
  - [ ] 1.1 Create `features/sets/quickPick.ts`
  - [ ] 1.2 Export `generateQuickPick(setSize: ValidSetSize): Result<QuickPickResult, Error>` where `QuickPickResult = { numbers: number[], strongNumber: number }`
  - [ ] 1.3 Use Fisher-Yates shuffle on array [1..37], take first `setSize` elements, sort ascending
  - [ ] 1.4 Generate `strongNumber` as `Math.floor(Math.random() * 7) + 1`
  - [ ] 1.5 Return `ok({ numbers, strongNumber })`
  - [ ] 1.6 Import `Result`, `ok` from `lib/result`
  - [ ] 1.7 Export `ValidSetSize` type from `features/sets/hooks/useSetBuilder.ts` so quickPick can import it
- [ ] Task 2: Write quickPick tests (AC: #9)
  - [ ] 2.1 Create `features/sets/quickPick.spec.ts`
  - [ ] 2.2 Test: returns ok Result
  - [ ] 2.3 Test: generates exactly `setSize` numbers for each valid size (6, 8, 10, 12)
  - [ ] 2.4 Test: all numbers in range 1-37
  - [ ] 2.5 Test: no duplicate numbers
  - [ ] 2.6 Test: numbers sorted ascending
  - [ ] 2.7 Test: strongNumber in range 1-7
  - [ ] 2.8 Test: run 100 iterations to verify statistical properties (no out-of-range, no duplicates)
- [ ] Task 3: Add `applyQuickPick` action to useSetBuilder hook (AC: #1, #4, #5)
  - [ ] 3.1 Add `applyQuickPick()` to `useSetBuilder` that calls `generateQuickPick(setSize)`, replaces `selectedNumbers` and `strongNumber`
  - [ ] 3.2 After apply: `isComplete` should be `true` (all numbers + strong selected)
  - [ ] 3.3 Add tests in `useSetBuilder.spec.ts`: applyQuickPick sets numbers matching setSize, sets strongNumber, isComplete is true
- [ ] Task 4: Add `hasSeenQuickPickPrompt` to UI store (AC: #10, #11)
  - [ ] 4.1 Add `hasSeenQuickPickPrompt: boolean` (default `false`) to `UIState` in `features/ui/uiStore.ts`
  - [ ] 4.2 Add `dismissQuickPickPrompt: () => void` action that sets it to `true`
  - [ ] 4.3 Add test in `features/ui/uiStore.spec.ts`: `dismissQuickPickPrompt` sets flag to true, persists across rehydration
- [ ] Task 5: Create QuickPickButton component (AC: #1, #2, #3, #6, #7)
  - [ ] 5.1 Create `features/sets/components/quickPickButton.tsx`
  - [ ] 5.2 Button with dice icon (lucide-react-native `Dices`) + "Quick Pick" label
  - [ ] 5.3 Style: `bg-primary dark:bg-primary-dark`, white text, `rounded-full`, `px-6 py-3`, full-width within `px-screenPadding`
  - [ ] 5.4 `onPress` calls parent's `onQuickPick` callback
  - [ ] 5.5 `accessibilityRole="button"`, `accessibilityLabel="Quick Pick — generate random numbers"`
  - [ ] 5.6 Touch target >= 44px via `minHeight: 48`
- [ ] Task 6: Add stagger animation to BuildScreen (AC: #2, #3, #7)
  - [ ] 6.1 Add `isAnimating` ref to BuildScreen to prevent double-tap during animation
  - [ ] 6.2 On Quick Pick: clear current selections, then apply numbers one-by-one with 50ms stagger using `setTimeout` chain
  - [ ] 6.3 Each staggered number triggers `toggleNumber` which fires NumberCell's spring animation + haptic
  - [ ] 6.4 After stagger completes, set strongNumber in one final step
  - [ ] 6.5 If `useReducedMotion()` is true: skip stagger, apply all numbers instantly via `applyQuickPick()`
  - [ ] 6.6 Disable Quick Pick button during animation (`isAnimating` guard)
- [ ] Task 7: Add first-visit prompt to BuildScreen (AC: #10, #11)
  - [ ] 7.1 Read `hasSeenQuickPickPrompt` from `useUIStore`
  - [ ] 7.2 If `false` and no numbers selected: show prompt text "Tap Quick Pick to generate your first set" below the grid, above the Quick Pick button
  - [ ] 7.3 Style: `text-caption text-textSecondary dark:text-textSecondary-dark text-center`
  - [ ] 7.4 On first Quick Pick tap: call `dismissQuickPickPrompt()` then proceed with generation
  - [ ] 7.5 Prompt never shows again after dismissal (persisted in Zustand)
- [ ] Task 8: Update BuildScreen layout (AC: #1, #4, #5, #6)
  - [ ] 8.1 Add QuickPickButton below StrongNumberRow
  - [ ] 8.2 Wire `onQuickPick` to stagger animation logic (Task 6)
  - [ ] 8.3 Ensure Save button area activates when `isComplete` (placeholder for Story 2.4)
- [ ] Task 9: Update barrel exports
  - [ ] 9.1 Export `generateQuickPick` and `QuickPickResult` from `features/sets/index.ts`
  - [ ] 9.2 Export `QuickPickButton` from `features/sets/components/index.ts`
- [ ] Task 10: Write component tests (AC: #9)
  - [ ] 10.1 `features/sets/components/quickPickButton.spec.tsx` — renders button with label, calls onQuickPick on press, has correct a11y
  - [ ] 10.2 Update `features/sets/hooks/useSetBuilder.spec.ts` — test applyQuickPick
- [ ] Task 11: Verify
  - [ ] 11.1 `npx tsc --noEmit` — clean
  - [ ] 11.2 `npx jest --passWithNoTests` — all pass

## Dev Notes

### CRITICAL: Existing Code to Modify

1. **`features/sets/hooks/useSetBuilder.ts`** — Add `applyQuickPick()` action. Import `generateQuickPick` from `../quickPick`. Export `ValidSetSize` type so quickPick.ts can use it.

2. **`features/sets/buildScreen.tsx`** — Add QuickPickButton below StrongNumberRow. Add stagger animation logic. Add first-visit prompt.

3. **`features/ui/uiStore.ts`** — Add `hasSeenQuickPickPrompt` boolean + `dismissQuickPickPrompt` action. Already persisted via AsyncStorage.

4. **`features/sets/components/index.ts`** — Add QuickPickButton export.

5. **`features/sets/index.ts`** — Add quickPick exports.

### Quick Pick Generation Algorithm

```typescript
// features/sets/quickPick.ts
import { Result, ok } from '../../lib/result';

type ValidSetSize = 6 | 8 | 10 | 12;

export interface QuickPickResult {
  numbers: number[];
  strongNumber: number;
}

export function generateQuickPick(setSize: ValidSetSize): Result<QuickPickResult, Error> {
  // Fisher-Yates shuffle on [1..37], take first setSize, sort ascending
  const pool = Array.from({ length: 37 }, (_, i) => i + 1);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const numbers = pool.slice(0, setSize).sort((a, b) => a - b);
  const strongNumber = Math.floor(Math.random() * 7) + 1;
  return ok({ numbers, strongNumber });
}
```

**Why Fisher-Yates:** Uniform distribution, O(n), no retry loops. Perfect for lottery number generation.

### Stagger Animation Pattern

```typescript
// In BuildScreen:
const isAnimating = useRef(false);
const reduceMotion = useReducedMotion();

const handleQuickPick = useCallback(() => {
  if (isAnimating.current) return;

  const result = generateQuickPick(setSize);
  if (!result.ok) return;

  const { numbers, strongNumber } = result.data;

  if (reduceMotion) {
    // Instant apply — no animation
    applyQuickPick();
    return;
  }

  // Stagger: clear first, then add one by one
  isAnimating.current = true;
  clear();

  numbers.forEach((n, i) => {
    setTimeout(() => {
      toggleNumber(n); // This triggers NumberCell spring animation + haptic
      if (i === numbers.length - 1) {
        // Last number — now set strong
        setTimeout(() => {
          selectStrong(strongNumber);
          isAnimating.current = false;
        }, 50);
      }
    }, i * 50); // 50ms stagger per number
  });
}, [setSize, reduceMotion, clear, toggleNumber, selectStrong, applyQuickPick]);
```

**Important:** The stagger animation reuses NumberCell's existing spring animation + haptics from Story 2.1. Each `toggleNumber` call triggers the cell's `useEffect` which fires `withSequence(withSpring(1.05), withSpring(1.0))` and haptic. No new animation code needed in NumberCell.

### useSetBuilder Addition

```typescript
// Add to useSetBuilder:
const applyQuickPick = useCallback(() => {
  const result = generateQuickPick(setSize);
  if (!result.ok) return;
  setSelectedNumbers(result.data.numbers);
  setStrongNumber(result.data.strongNumber);
}, [setSize]);
```

### UI Store Addition

```typescript
// Add to UIState interface:
hasSeenQuickPickPrompt: boolean;
dismissQuickPickPrompt: () => void;

// Add to create:
hasSeenQuickPickPrompt: false,
dismissQuickPickPrompt: () => set({ hasSeenQuickPickPrompt: true }),
```

### QuickPickButton Pattern

```typescript
import { Pressable, Text } from 'react-native';
import { Dices } from 'lucide-react-native';

export function QuickPickButton({ onQuickPick }: { onQuickPick: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Quick Pick — generate random numbers"
      onPress={onQuickPick}
      className="bg-primary dark:bg-primary-dark rounded-full px-6 py-3 flex-row items-center justify-center mx-screenPadding"
      style={{ minHeight: 48 }}
    >
      <Dices size={20} color="white" style={{ marginEnd: 8 }} />
      <Text className="text-body font-semibold text-white">Quick Pick</Text>
    </Pressable>
  );
}
```

### First-Visit Prompt

- Reads `hasSeenQuickPickPrompt` from `useUIStore()`
- Shows only when: `!hasSeenQuickPickPrompt && selectedNumbers.length === 0`
- Dismissed permanently on first Quick Pick tap
- Simple text element, no complex component needed

### What This Story Does NOT Do

- Does NOT save sets (Story 2.4)
- Does NOT implement Smart Pick / Guru Pick (Story 6.x)
- Does NOT implement bulk generation (Story 6.3)
- Does NOT add the Save button itself (Story 2.4 adds it)
- Does NOT wire to Supabase (Epic 8)

### Previous Story Intelligence (Stories 2.1 + 2.2)

**From Story 2.1:**
- NumberCell already has spring animation (`withSequence(withSpring(1.05), withSpring(1.0))`) + haptics (Medium select, Light deselect)
- `useSetBuilder` returns `toggleNumber`, `selectStrong`, `clear`, `isComplete`, `atMax`
- `jest.setup.js` already mocks `react-native-reanimated` and `react-native-worklets`
- Dynamic cell sizing with GAP=6 for iPhone SE compatibility

**From Story 2.2:**
- `useSetBuilder` now has `setSize`, `changeSetSize`, `ValidSetSize` type, `VALID_SIZES` set
- `SetSizePicker` and `CombinationBadge` in BuildScreen between header and grid
- `ValidSetSize` type is defined in useSetBuilder.ts — export it for quickPick.ts to import

**Code review patterns to follow:**
- Type narrowing with union types (e.g., `ValidSetSize = 6 | 8 | 10 | 12`)
- Runtime guards for invalid values
- `py-2` padding on pressable elements
- Tests verify identity of data, not just counts

### Architecture Compliance

- **Pure function for generation:** `quickPick.ts` is a pure function with no side effects, returns `Result` type per architecture doc
- **Feature owns its code:** `features/sets/quickPick.ts` per architecture file structure
- **Result type:** Import from `lib/result.ts`, never throw from domain logic
- **lucide-react-native:** Already installed, use `Dices` icon
- **Zustand persist:** UI store already persisted, just add new field

### Testing Notes

- `quickPick.spec.ts` tests pure function — no mocks needed
- Run 100 iterations to verify no out-of-range values (statistical confidence)
- Mock `generateQuickPick` in `useSetBuilder.spec.ts` if needed, or test integration directly
- `quickPickButton.spec.tsx` — simple render + press test
- `expo-haptics` already mocked in `jest.setup.js` (from Story 2.1)

### References

- [Source: epics.md#Story 2.3] — Full acceptance criteria
- [Source: prd.md#FR6] — Quick Pick (free, unlimited)
- [Source: architecture.md#Feature Module Structure] — `features/sets/quickPick.ts` location
- [Source: architecture.md#Result Type] — Result<T, E> for fallible operations
- [Source: lib/result.ts] — ok/err helpers
- [Source: lib/types.ts#SetSource] — 'quick_pick' source type

## Dev Agent Record

### Agent Model Used

### Debug Log References

### Completion Notes List

### File List
