# Story 2.2: Variable Set Sizes & Combination Badge

Status: review

## Story

As a strategist,
I want to select 8, 10, or 12 numbers for systematic play,
So that I can cover more combinations and increase my strategy coverage.

## Acceptance Criteria

1. **AC1:** Pill tabs displayed above the grid: 6 | 8 | 10 | 12, default = 6
2. **AC2:** Active pill uses primary fill, inactive uses surface fill with border
3. **AC3:** Tapping a different set size changes the grid's max selections
4. **AC4:** Counter updates to reflect new size (e.g., "6/8")
5. **AC5:** If user had more numbers selected than new size allows, excess are trimmed (most recent deselected)
6. **AC6:** When set size > 6, a "Covers X combinations" badge appears: 8→28, 10→210, 12→924
7. **AC7:** Badge disappears for standard 6-number sets
8. **AC8:** Strong Number remains 1 selection (1-7) regardless of set size
9. **AC9:** Tests verify: size change updates max, excess trimmed, combination badge values correct

## Tasks / Subtasks

- [ ] Task 1: Create SetSizePicker component (AC: #1, #2)
  - [ ] 1.1 Create `features/sets/components/setSizePicker.tsx`
  - [ ] 1.2 Horizontal row of pill buttons: 6, 8, 10, 12
  - [ ] 1.3 Active pill: `bg-primary dark:bg-primary-dark`, white text
  - [ ] 1.4 Inactive pill: `bg-surface dark:bg-surface-dark`, `border border-border dark:border-border-dark`, text color
  - [ ] 1.5 Accept `value`, `onChange` props. Touch targets >= 44px. `accessibilityRole="radiogroup"`
- [ ] Task 2: Create CombinationBadge component (AC: #6, #7)
  - [ ] 2.1 Create `features/sets/components/combinationBadge.tsx`
  - [ ] 2.2 Accept `setSize` prop. Show "Covers X combinations" when setSize > 6
  - [ ] 2.3 Combination formula: C(n,6) = n! / (6! × (n-6)!). Precompute: {8:28, 10:210, 12:924}
  - [ ] 2.4 Return null for setSize === 6
  - [ ] 2.5 Style: caption size, textSecondary color, centered
- [ ] Task 3: Upgrade useSetBuilder hook (AC: #3, #4, #5, #8)
  - [ ] 3.1 Add `setSize` state (default 6) and `changeSetSize(n)` action
  - [ ] 3.2 When setSize decreases below selectedNumbers.length, trim excess (remove from end — most recently added)
  - [ ] 3.3 `maxNumbers` derives from `setSize`
  - [ ] 3.4 `strongNumber` unaffected by set size changes
- [ ] Task 4: Update BuildScreen (AC: #1, #4, #6)
  - [ ] 4.1 Add SetSizePicker between header and grid
  - [ ] 4.2 Add CombinationBadge next to or below counter
  - [ ] 4.3 Counter uses `maxNumbers` from hook (already wired from Story 2.1 P5 patch)
- [ ] Task 5: Update barrel exports
  - [ ] 5.1 Export SetSizePicker and CombinationBadge from `features/sets/components/index.ts`
- [ ] Task 6: Write tests (AC: #9)
  - [ ] 6.1 `features/sets/components/setSizePicker.spec.tsx` — renders 4 pills, calls onChange on press, active style
  - [ ] 6.2 `features/sets/components/combinationBadge.spec.tsx` — returns null for 6, shows "28" for 8, "210" for 10, "924" for 12
  - [ ] 6.3 `features/sets/hooks/useSetBuilder.spec.ts` — add tests: changeSetSize trims excess, setSize updates maxNumbers
- [ ] Task 7: Verify
  - [ ] 7.1 `npx tsc --noEmit` — clean
  - [ ] 7.2 `npx jest --passWithNoTests` — all pass

## Dev Notes

### CRITICAL: Existing Code to Modify

1. **`features/sets/hooks/useSetBuilder.ts`** — Add `setSize` state and `changeSetSize` action. `maxNumbers` should derive from `setSize`. Trim `selectedNumbers` when setSize decreases.

2. **`features/sets/buildScreen.tsx`** — Already uses `maxNumbers` from hook (P5 patch from 2.1 CR). Add SetSizePicker and CombinationBadge.

3. **`features/sets/components/index.ts`** — Add new component exports.

### Combination Values (precomputed)

```typescript
const COMBINATIONS: Record<number, number> = {
  6: 1,    // standard — don't show badge
  8: 28,   // C(8,6) = 28
  10: 210,  // C(10,6) = 210
  12: 924,  // C(12,6) = 924
};
```

### SetSizePicker Pattern

```typescript
const SET_SIZES = [6, 8, 10, 12] as const;

export function SetSizePicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <View accessibilityRole="radiogroup" className="flex-row gap-2 px-screenPadding">
      {SET_SIZES.map((size) => {
        const isActive = value === size;
        return (
          <Pressable
            key={size}
            accessibilityRole="radio"
            accessibilityState={{ checked: isActive }}
            onPress={() => onChange(size)}
            className={`px-4 items-center justify-center rounded-full ${
              isActive ? 'bg-primary dark:bg-primary-dark' : 'bg-surface dark:bg-surface-dark border border-border dark:border-border-dark'
            }`}
            style={{ minHeight: 44 }}
          >
            <Text className={isActive ? 'text-white font-semibold' : 'text-text dark:text-text-dark'}>
              {size}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
```

### useSetBuilder Upgrade

```typescript
// Add to existing hook:
const [setSize, setSetSize] = useState(maxNumbers);

const changeSetSize = useCallback((newSize: number) => {
  setSetSize(newSize);
  setSelectedNumbers((prev) => {
    if (prev.length > newSize) return prev.slice(0, newSize); // trim most recent (end)
    return prev;
  });
}, []);

// maxNumbers now derives from setSize
// Remove the maxNumbers parameter — use setSize directly
```

**Important:** The hook's `maxNumbers` should now equal `setSize`, not the constructor parameter. The constructor sets the initial `setSize`.

### Excess Trimming Logic

"Most recent deselected" = trim from the end of the array. Since `toggleNumber` appends to the end, `prev.slice(0, newSize)` keeps the earliest selections.

### What This Story Does NOT Do

- Does NOT implement Quick Pick (Story 2.3)
- Does NOT save sets (Story 2.4)
- Does NOT add animation to size change

### Previous Story Intelligence (Story 2.1)

- NumberGrid accepts `maxSelections` and `onToggleNumber` — already wired to hook
- BuildScreen already uses `maxNumbers` from hook for counter and grid
- NumberCell has `disabled` prop for max enforcement
- `useSetBuilder` returns `atMax` boolean

### References

- [Source: epics.md#Story 2.2] — Acceptance criteria
- [Source: prd.md#FR2-FR3] — Variable set sizes, combination badge
- [Source: architecture.md#sets table] — set_size column (6/8/10/12)

## Dev Agent Record

### Agent Model Used

### Debug Log References

### Completion Notes List

### File List
