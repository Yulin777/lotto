# Story 2.1: Number Grid & Strong Number Selection

Status: done

## Story

As a user,
I want to tap numbers on a grid to build my lotto set,
So that I can manually choose the numbers I believe in.

## Acceptance Criteria

1. **AC1:** Grid displays numbers 1-37 in 7 columns with dynamic cell sizing: `cellSize = (screenWidth - 2*screenPadding - 6*gap) / 7`
2. **AC2:** Tapping a number selects it (primary red fill + shadow pop), tapping again deselects (flat, border only)
3. **AC3:** Selected cell animates with `withSpring()` scale 1.0→1.05→1.0
4. **AC4:** Haptic medium impact fires on select, light tap on deselect
5. **AC5:** Strong Number row (1-7) below main grid: gold border unselected, gold fill when selected, limited to exactly 1 selection
6. **AC6:** Counter shows selection progress (e.g., "4/6")
7. **AC7:** Maximum selection enforced based on current set size (default 6 for this story)
8. **AC8:** Cells are perfectly round (border-radius full, aspect-ratio 1), numbers in Courier font weight 600
9. **AC9:** All cells have minimum 44x44pt touch targets with `hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}`
10. **AC10:** `accessibilityLabel="Number 17, selected"` / `"Number 17"`, `accessibilityRole="button"` on all cells
11. **AC11:** Unit tests verify: selecting adds to state, deselecting removes, max N enforced, Strong Number limited to 1-7
12. **AC12:** Supabase migration 002 creates `sets` table with RLS (users CRUD own sets only)

## Tasks / Subtasks

- [ ] Task 1: Upgrade NumberCell with Reanimated animation + haptics (AC: #2, #3, #4, #8, #9, #10)
  - [ ] 1.1 Move `components/numberCell.tsx` → `features/sets/components/numberCell.tsx` (feature owns its code)
  - [ ] 1.2 Move `components/numberCell.spec.tsx` → `features/sets/components/numberCell.spec.tsx`
  - [ ] 1.3 Update `components/numberCell.tsx` to re-export from new location (backward compat if any imports)
  - [ ] 1.4 Wrap cell in `Animated.View` with `useAnimatedStyle` for spring scale on selection
  - [ ] 1.5 Add `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)` on select, `Light` on deselect
  - [ ] 1.6 Add `variant` prop: `'regular' | 'strong'` — controls color scheme (red vs gold)
  - [ ] 1.7 Add `hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}` to Pressable
  - [ ] 1.8 Dynamic sizing via `size` prop (number, computed by parent grid). **Remove `w-touch h-touch` NativeWind classes** — replace with inline `style={{ width: size, height: size }}`
  - [ ] 1.9 Respect `reduceMotion` — skip animation when accessibility setting is on
- [ ] Task 2: Create NumberGrid component (AC: #1, #6, #7)
  - [ ] 2.1 Create `features/sets/components/numberGrid.tsx`
  - [ ] 2.2 Use `useWindowDimensions()` to compute `cellSize = (width - 2*16 - 6*gap) / 7`
  - [ ] 2.3 Render cells 1-37 in a `flexWrap` layout with 7 columns
  - [ ] 2.4 Accept `selectedNumbers`, `maxSelections`, `onToggleNumber` props
  - [ ] 2.5 Enforce max selections in `onToggleNumber` — ignore tap if at max and number not already selected. Set `accessibilityState={{ disabled: true }}` on unselected cells when max reached.
  - [ ] 2.6 Counter display: "{selected.length}/{maxSelections}"
- [ ] Task 3: Create StrongNumberRow component (AC: #5)
  - [ ] 3.1 Create `features/sets/components/strongNumberRow.tsx`
  - [ ] 3.2 Row of 7 cells (1-7) using NumberCell with `variant="strong"`
  - [ ] 3.3 Accept `selectedStrong`, `onSelectStrong` props
  - [ ] 3.4 Single selection: tapping a new number replaces previous selection
  - [ ] 3.5 Label: "Strong Number" above the row
- [ ] Task 4: Create selection state hook (AC: #2, #5, #7)
  - [ ] 4.1 Create `features/sets/hooks/useSetBuilder.ts`
  - [ ] 4.2 Local state: `selectedNumbers: number[]`, `strongNumber: number | null`, `setSize: number` (default 6)
  - [ ] 4.3 `toggleNumber(n)`: add if not selected and under max, remove if selected
  - [ ] 4.4 `selectStrong(n)`: set to n (or null if same number tapped — deselect)
  - [ ] 4.5 `clear()`: reset all selections
  - [ ] 4.6 Computed: `isComplete` = selectedNumbers.length === setSize && strongNumber !== null
- [ ] Task 5: Rewrite BuildScreen with grid + strong number (AC: #1, #5, #6)
  - [ ] 5.1 Replace placeholder in `features/sets/buildScreen.tsx`
  - [ ] 5.2 Layout: SafeAreaView → header "Build Your Set" → counter → NumberGrid → "Strong Number" label → StrongNumberRow
  - [ ] 5.3 All above-the-fold — no ScrollView needed (grid + strong row fit on smallest device 375pt)
  - [ ] 5.4 Use logical properties (start/end) for RTL readiness
- [ ] Task 6: Supabase migration 002 — sets table (AC: #12)
  - [ ] 6.1 Create `supabase/migrations/002_create_sets_table.sql`
  - [ ] 6.2 Columns: id (UUID PK default gen_random_uuid()), user_id (UUID FK auth.uid NOT NULL), numbers (int[] NOT NULL), strong_number (int NOT NULL CHECK 1-7), set_size (int NOT NULL DEFAULT 6 CHECK IN (6,8,10,12)), is_double_lotto (bool DEFAULT false), is_pinned (bool DEFAULT false), source (text NOT NULL CHECK IN ('manual','quick_pick','smart_pick')), filter_config (jsonb), created_at (timestamptz DEFAULT now())
  - [ ] 6.3 RLS: enable, policy "Users CRUD own sets" using (auth.uid() = user_id)
  - [ ] 6.4 Index on user_id for query performance
- [ ] Task 7: Write tests (AC: #11)
  - [ ] 7.1 `features/sets/components/numberCell.spec.tsx` — update existing tests + add animation/haptics mock tests
  - [ ] 7.2 `features/sets/components/numberGrid.spec.tsx` — renders 37 cells, enforces max selections, counter text
  - [ ] 7.3 `features/sets/components/strongNumberRow.spec.tsx` — renders 7 cells, single selection, replaces on new tap
  - [ ] 7.4 `features/sets/hooks/useSetBuilder.spec.ts` — toggleNumber, selectStrong, max enforcement, isComplete, clear
- [ ] Task 8: Update barrel exports
  - [ ] 8.1 Create `features/sets/components/index.ts` — export NumberCell, NumberGrid, StrongNumberRow
  - [ ] 8.2 Create `features/sets/hooks/index.ts` — export useSetBuilder
  - [ ] 8.3 Update `features/sets/index.ts` — add re-exports from components and hooks
- [ ] Task 9: Verify everything works
  - [ ] 9.1 Run `npx tsc --noEmit` — clean
  - [ ] 9.2 Run `npx jest --passWithNoTests` — all pass
  - [ ] 9.3 Grep: no `left`/`right`/`ml-`/`mr-`/`pl-`/`pr-` in new files

## Dev Notes

### CRITICAL: Existing Code to Reuse

1. **`components/numberCell.tsx`** — Already exists with basic implementation and 5 tests. Move to `features/sets/components/` and enhance with Reanimated + haptics. Do NOT start from scratch.

2. **`lib/types.ts`** — `LottoSet` and `SetSource` types already defined. Use as-is for type references. Do NOT duplicate.

3. **`react-native-reanimated` (4.2.1)** and **`expo-haptics` (~55.0.11)** — Already installed. Import directly.

4. **Design tokens in `tailwind.config.js`** — `primary`, `strong` (gold), `surface`, `border`, `text` tokens all ready. `strong` = `{ DEFAULT: '#F59E0B', dark: '#FBBF24' }`.

5. **`app/(tabs)/index.tsx`** — Thin wrapper with ErrorBoundary. Do NOT modify.

### NumberCell Enhancement Pattern

```typescript
// features/sets/components/numberCell.tsx
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useReducedMotion } from 'react-native-reanimated';

interface NumberCellProps {
  value: number;
  selected?: boolean;
  onPress?: (value: number) => void;
  variant?: 'regular' | 'strong';  // controls red vs gold
  size?: number;                    // dynamic cell size from parent
}

// Animation: withSpring scale 1.0 → 1.05 → 1.0
// selected=true → scale up, selected=false → scale down
// Use useEffect to react to `selected` changes
const scale = useSharedValue(1);
useEffect(() => {
  if (reduceMotion) return;
  scale.value = withSpring(selected ? 1.05 : 1, { damping: 15, stiffness: 150 });
}, [selected]);

// After spring settles, return to 1.0 (for the "pop then settle" effect)
// Actually: spring naturally settles. 1.05 IS the selected resting state per spec?
// Re-read AC3: "scale to 1.05 then settles to 1.0" → pop then return
// Use withSequence: withSpring(1.05), withSpring(1.0)
```

**Clarification on AC3:** The cell should pop to 1.05 then settle back to 1.0 (not stay at 1.05). Use `withSequence(withSpring(1.05, ...), withSpring(1.0, ...))` on select. On deselect, same pattern works.

### Color Schemes by Variant

| Variant | Unselected | Selected |
|---------|-----------|----------|
| `regular` | `border border-border`, `bg-surface` | `bg-primary`, white text, shadow |
| `strong` | `border border-strong`, `bg-surface` | `bg-strong`, white text, shadow |

Dark mode: use `dark:` prefixes. Strong gold: `border-strong dark:border-strong-dark`, `bg-strong dark:bg-strong-dark`.

### Dynamic Cell Sizing

```typescript
import { useWindowDimensions } from 'react-native';

const COLUMNS = 7;
const SCREEN_PADDING = 16; // matches screenPadding token
const GAP = 6; // gap between cells (6 not 8 — ensures 44px+ cells on iPhone SE 375pt)

const { width } = useWindowDimensions();
const cellSize = Math.floor((width - 2 * SCREEN_PADDING - (COLUMNS - 1) * GAP) / COLUMNS);
```

Cell size must be at least 44px (touch target). On iPhone SE (375pt): `(375 - 32 - 48) / 7 = 42.1` — just under 44px. The `hitSlop` compensates, but consider reducing GAP to 6 to get `(375 - 32 - 36) / 7 = 43.9` which with hitSlop meets 44px. Use `GAP = 6`.

### Grid Layout

```typescript
// Use flexWrap with explicit gap
<View className="flex-row flex-wrap" style={{ gap: GAP }}>
  {Array.from({ length: 37 }, (_, i) => i + 1).map((n) => (
    <NumberCell
      key={n}
      value={n}
      selected={selectedNumbers.includes(n)}
      onPress={onToggleNumber}
      size={cellSize}
    />
  ))}
</View>
```

### useSetBuilder Hook

```typescript
// features/sets/hooks/useSetBuilder.ts
import { useState, useCallback, useMemo } from 'react';

export function useSetBuilder(maxNumbers = 6) {
  const [selectedNumbers, setSelectedNumbers] = useState<number[]>([]);
  const [strongNumber, setStrongNumber] = useState<number | null>(null);

  const toggleNumber = useCallback((n: number) => {
    setSelectedNumbers((prev) => {
      if (prev.includes(n)) return prev.filter((x) => x !== n);
      if (prev.length >= maxNumbers) return prev; // enforce max
      return [...prev, n];
    });
  }, [maxNumbers]);

  const selectStrong = useCallback((n: number) => {
    setStrongNumber((prev) => (prev === n ? null : n));
  }, []);

  const clear = useCallback(() => {
    setSelectedNumbers([]);
    setStrongNumber(null);
  }, []);

  const isComplete = selectedNumbers.length === maxNumbers && strongNumber !== null;

  return { selectedNumbers, strongNumber, toggleNumber, selectStrong, clear, isComplete };
}
```

### Haptics Pattern

```typescript
import * as Haptics from 'expo-haptics';

// On select:
Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

// On deselect:
Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
```

Haptics calls are fire-and-forget (no await needed). They silently fail on simulators.

### Reduce Motion Support

```typescript
import { useReducedMotion } from 'react-native-reanimated';

const reduceMotion = useReducedMotion();
// If reduceMotion: skip withSpring, set scale directly
```

### Supabase Migration

```sql
-- supabase/migrations/002_create_sets_table.sql
CREATE TABLE sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  numbers INT[] NOT NULL,
  strong_number INT NOT NULL CHECK (strong_number BETWEEN 1 AND 7),
  set_size INT NOT NULL DEFAULT 6 CHECK (set_size IN (6, 8, 10, 12)),
  is_double_lotto BOOLEAN NOT NULL DEFAULT FALSE,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  source TEXT NOT NULL CHECK (source IN ('manual', 'quick_pick', 'smart_pick')),
  filter_config JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS
ALTER TABLE sets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users CRUD own sets"
  ON sets FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Index for user queries
CREATE INDEX idx_sets_user_id ON sets (user_id);
```

Note: This migration is for schema definition. Zustand is the source of truth until Epic 8 (Cloud Sync). The table exists so data can sync later.

### Testing Approach

**Mock Reanimated and Haptics:**

```typescript
// Reanimated is already in transformIgnorePatterns in jest config
// expo-haptics needs a simple mock:
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium', Heavy: 'Heavy' },
}));
```

**useSetBuilder tests** — pure hook, use `renderHook` from `@testing-library/react-native`:

```typescript
import { renderHook, act } from '@testing-library/react-native';
```

### What This Story Does NOT Do

- Does NOT implement variable set sizes (Story 2.2 adds pill tabs for 6/8/10/12)
- Does NOT implement Quick Pick (Story 2.3)
- Does NOT save sets to Zustand store (Story 2.4)
- Does NOT implement clear/pin/delete (Story 2.5)
- Does NOT modify the tab layout or route wrapper
- Does NOT use the Supabase sets table for reads/writes yet (Epic 8)

### Previous Story Intelligence (from Stories 1.1–1.5)

**Patterns established:**
- NativeWind dark mode with `dark:` prefix classes
- Zustand persist with AsyncStorage + `createJSONStorage`
- Co-located tests with `.spec.ts/.spec.tsx` extension
- Feature module structure: `features/{domain}/index.ts` barrel export
- ErrorBoundary per-screen in route wrappers
- jest-expo preset, transformIgnorePatterns includes reanimated
- Logical properties (start/end) for RTL readiness
- `useColorScheme()` + `C` tokens for icon colors that need dark mode

**Code review patterns to follow:**
- Icon colors via `isDark ? C.tokenDark : C.token` (not hardcoded hex)
- Disabled interactive elements need `accessibilityState={{ disabled: true }}`
- Handle edge states (loading, error, offline)

### Architecture Compliance

- **Feature owns its code:** NumberCell moves from `components/` to `features/sets/components/`
- **Thin route wrappers:** `app/(tabs)/index.tsx` unchanged
- **Data types in `lib/types.ts`:** Shared across features
- **Zustand for local state:** useSetBuilder is local component state for now; becomes Zustand in Story 2.4
- **Above-the-fold:** Grid + strong row must fit without scrolling on 375pt

### References

- [Source: epics.md#Story 2.1] — Full acceptance criteria
- [Source: prd.md#FR1] — Manual number selection
- [Source: architecture.md#Feature Module Structure] — features/sets/ layout
- [Source: architecture.md#Data Contract] — LottoSet type
- [Source: ux-design-specification.md#Build Screen] — Grid layout, cell sizing, above-the-fold
- [Source: ux-design-specification.md#Micro-Interactions] — Spring animation, haptic feedback
- [Source: ux-design-specification.md#Accessibility] — Touch targets, screen reader labels, reduce motion

## Dev Agent Record

### Agent Model Used
Claude Opus 4.6

### Debug Log References
- `react-native-worklets` native module errors in Jest — fixed by mocking both worklets and reanimated in `jest.setup.js`
- Reanimated `setUpTests()` approach doesn't work with worklets v0.7.2 — manual mock needed

### Completion Notes List
- NumberCell upgraded: Reanimated spring animation (withSequence pop-settle), haptics (Medium select / Light deselect), variant prop (regular/strong), dynamic sizing, disabled state, hitSlop
- NumberGrid: 37 cells, 7 columns, dynamic cellSize from useWindowDimensions, max enforcement via disabled prop
- StrongNumberRow: 7 gold-variant cells, single selection replace behavior, "Strong Number" label
- useSetBuilder hook: toggleNumber, selectStrong, clear, isComplete, atMax — pure local state
- BuildScreen: header + counter + grid + strong row, above-the-fold layout
- Migration 002: sets table with RLS, CHECK constraints, user_id index
- jest.setup.js: added react-native-reanimated + worklets mocks for all component tests
- Old components/numberCell.tsx now re-exports from features/sets/components/
- 24 new tests (8 numberCell, 3 numberGrid, 4 strongNumberRow, 9 useSetBuilder), 58 total passing

### File List
- `features/sets/components/numberCell.tsx` — Created (upgraded with Reanimated + haptics)
- `features/sets/components/numberCell.spec.tsx` — Created (8 tests)
- `features/sets/components/numberGrid.tsx` — Created (37-cell grid)
- `features/sets/components/numberGrid.spec.tsx` — Created (3 tests)
- `features/sets/components/strongNumberRow.tsx` — Created (1-7 gold row)
- `features/sets/components/strongNumberRow.spec.tsx` — Created (4 tests)
- `features/sets/components/index.ts` — Created (barrel export)
- `features/sets/hooks/useSetBuilder.ts` — Created (selection state hook)
- `features/sets/hooks/useSetBuilder.spec.ts` — Created (9 tests)
- `features/sets/hooks/index.ts` — Created (barrel export)
- `features/sets/buildScreen.tsx` — Rewritten (grid + strong row layout)
- `features/sets/index.ts` — Updated (added component + hook exports)
- `components/numberCell.tsx` — Updated (re-export from features/sets)
- `jest.setup.js` — Updated (added reanimated + worklets mocks)
- `supabase/migrations/002_create_sets_table.sql` — Created (sets table + RLS)
