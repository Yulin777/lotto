# Story 2.4: Save Set & My Sets List

Status: review

## Story

As a user,
I want to save my set and see all my saved sets in a list,
So that I can build a collection of sets I care about.

## Acceptance Criteria

1. **AC1:** Tapping Save on a complete set saves to Zustand setStore with persist middleware (key: 'sets-storage')
2. **AC2:** Set is also inserted to Supabase `sets` table via background mutation (non-blocking)
3. **AC3:** Success haptic fires on save
4. **AC4:** Set source is recorded (manual or quick_pick)
5. **AC5:** Grid resets to empty after save
6. **AC6:** My Sets tab displays all saved sets using FlashList
7. **AC7:** Each set card shows: 4px left accent stripe (red=Quick Pick, grey=Manual), source badge, number circles (Courier 600, round) with Strong Number in gold circle, creation date
8. **AC8:** Set cards have soft shadow (light mode) or border accent (dark mode), rounded corners (16px)
9. **AC9:** Sets ordered: pinned first, then by creation date descending
10. **AC10:** Sets accessible offline from Zustand persist (FR17)
11. **AC11:** First-time save shows one-time Guru Pick nudge: "Want a smarter set? Try Guru Pick" (dismissible, tracked via `hasSeenGuruNudge` in UI store)
12. **AC12:** `setStore.spec.ts` verifies: addSet adds to array, removeSet removes by id, togglePin flips is_pinned, persist key is 'sets-storage'

## Tasks / Subtasks

- [ ] Task 1: Create setStore Zustand store (AC: #1, #4, #10, #12)
  - [ ] 1.1 Create `features/sets/setStore.ts`
  - [ ] 1.2 Interface: `sets: LottoSet[]`, `addSet(set: Omit<LottoSet, 'id' | 'createdAt'>): void`, `removeSet(id: string): void`, `togglePin(id: string): void`
  - [ ] 1.3 `addSet` generates UUID via `crypto.randomUUID()`, sets `createdAt` to `new Date().toISOString()`
  - [ ] 1.4 Persist with key `'sets-storage'`, storage `createJSONStorage(() => AsyncStorage)`
  - [ ] 1.5 Import `LottoSet` from `lib/types.ts`
- [ ] Task 2: Write setStore tests (AC: #12)
  - [ ] 2.1 Create `features/sets/setStore.spec.ts`
  - [ ] 2.2 Test: addSet adds to array with generated id and createdAt
  - [ ] 2.3 Test: removeSet removes by id
  - [ ] 2.4 Test: togglePin flips isPinned
  - [ ] 2.5 Test: persist key is 'sets-storage'
- [ ] Task 3: Add Save button to BuildScreen (AC: #1, #3, #4, #5)
  - [ ] 3.1 Create `features/sets/components/saveButton.tsx` — disabled until `isComplete`, primary style
  - [ ] 3.2 On press: build `LottoSet` object from hook state, determine `source` ('manual' if user toggled numbers, 'quick_pick' if applyQuickPick was last action)
  - [ ] 3.3 Call `addSet` from setStore
  - [ ] 3.4 Fire `Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)`
  - [ ] 3.5 Call `clear()` from useSetBuilder to reset grid
  - [ ] 3.6 Add `lastAction` ref to BuildScreen to track 'manual' vs 'quick_pick' source
- [ ] Task 4: Add Guru Pick nudge to UI store (AC: #11)
  - [ ] 4.1 Add `hasSeenGuruNudge: boolean` (default `false`) to UIState in `features/ui/uiStore.ts`
  - [ ] 4.2 Add `dismissGuruNudge: () => void` action
  - [ ] 4.3 Add test in `features/ui/uiStore.spec.ts`
- [ ] Task 5: Show Guru Pick nudge after first save (AC: #11)
  - [ ] 5.1 After first save, if `!hasSeenGuruNudge`, show a dismissible banner/text: "Want a smarter set? Try Guru Pick"
  - [ ] 5.2 Dismiss button calls `dismissGuruNudge()`, banner disappears permanently
- [ ] Task 6: Create SetCard component (AC: #7, #8)
  - [ ] 6.1 Create `features/sets/components/setCard.tsx`
  - [ ] 6.2 Props: `set: LottoSet`
  - [ ] 6.3 4px left accent stripe: red (`bg-primary`) for quick_pick, grey (`bg-textMuted dark:bg-textMuted-dark`) for manual
  - [ ] 6.4 Source badge text label: "Manual" / "Quick Pick"
  - [ ] 6.5 Number circles: Courier 600, round, small (24-28px), Strong Number in gold circle
  - [ ] 6.6 Creation date formatted (e.g., "Apr 6, 2026")
  - [ ] 6.7 Card: `bg-surface dark:bg-surface-dark`, rounded-2xl (16px), shadow-sm (light) / `border border-border dark:border-border-dark` (dark)
  - [ ] 6.8 Pin indicator: star icon if `isPinned`
- [ ] Task 7: Create EmptyState component (AC: #6)
  - [ ] 7.1 Create `features/sets/components/emptyState.tsx`
  - [ ] 7.2 Friendly icon + "Tap Quick Pick to generate your first set" + CTA button
  - [ ] 7.3 CTA navigates to Build tab (use `router.navigate('/(tabs)')` from expo-router)
- [ ] Task 8: Rewrite MySetsScreen with FlashList (AC: #6, #9, #10)
  - [ ] 8.1 Import `useSetStore` with selector for `sets`
  - [ ] 8.2 Sort: pinned first (`isPinned` desc), then `createdAt` desc
  - [ ] 8.3 Use `FlashList` with `estimatedItemSize={120}` and `renderItem` rendering `SetCard`
  - [ ] 8.4 Show `EmptyState` when `sets.length === 0`
  - [ ] 8.5 Header: "My Sets" + count badge
- [ ] Task 9: Background Supabase insert (AC: #2)
  - [ ] 9.1 In `addSet` action or via a separate `useSaveToSupabase` hook, insert to Supabase `sets` table after Zustand write
  - [ ] 9.2 Non-blocking: fire-and-forget, log errors to console, don't block UI
  - [ ] 9.3 Map camelCase to snake_case at query boundary
- [ ] Task 10: Update barrel exports
  - [ ] 10.1 Export `useSetStore` from `features/sets/index.ts`
  - [ ] 10.2 Export `SetCard`, `SaveButton`, `EmptyState` from `features/sets/components/index.ts`
- [ ] Task 11: Write component tests
  - [ ] 11.1 `features/sets/components/setCard.spec.tsx` — renders numbers, source badge, date, accent stripe color
  - [ ] 11.2 `features/sets/components/saveButton.spec.tsx` — disabled when not complete, enabled when complete, calls onSave
  - [ ] 11.3 `features/sets/components/emptyState.spec.tsx` — renders message and CTA
- [ ] Task 12: Verify
  - [ ] 12.1 `npx tsc --noEmit` — clean
  - [ ] 12.2 `npx jest --passWithNoTests` — all pass

## Dev Notes

### CRITICAL: Existing Code to Modify

1. **`features/sets/buildScreen.tsx`** — Add Save button below Quick Pick button. Track `lastAction` ref ('manual' vs 'quick_pick') to determine source. Wire save flow: addSet → haptic → clear.

2. **`features/sets/mySetsScreen.tsx`** — Replace placeholder with FlashList + SetCard + EmptyState.

3. **`features/ui/uiStore.ts`** — Add `hasSeenGuruNudge` + `dismissGuruNudge`.

4. **`features/sets/components/index.ts`** — Add new exports.

5. **`features/sets/index.ts`** — Add setStore export.

### Zustand Store Pattern (from architecture doc)

```typescript
// features/sets/setStore.ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { LottoSet, SetSource } from '../../lib/types';

interface SetState {
  sets: LottoSet[];
  addSet: (set: Omit<LottoSet, 'id' | 'createdAt'>) => void;
  removeSet: (id: string) => void;
  togglePin: (id: string) => void;
}

export const useSetStore = create<SetState>()(
  persist(
    (set) => ({
      sets: [],
      addSet: (newSet) =>
        set((s) => ({
          sets: [
            ...s.sets,
            {
              ...newSet,
              id: crypto.randomUUID(),
              createdAt: new Date().toISOString(),
            },
          ],
        })),
      removeSet: (id) =>
        set((s) => ({ sets: s.sets.filter((item) => item.id !== id) })),
      togglePin: (id) =>
        set((s) => ({
          sets: s.sets.map((item) =>
            item.id === id ? { ...item, isPinned: !item.isPinned } : item,
          ),
        })),
    }),
    {
      name: 'sets-storage',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
```

### SetCard Design

```
┌─────────────────────────────────┐
│ ▌ Quick Pick         Apr 6, 2026│  ← 4px red stripe + source badge + date
│ ▌                               │
│ ▌  ⑦ ⑭ ⑲ ㉓ ㉛ ㉟    ③       │  ← number circles + gold strong number
│ ▌                               │
└─────────────────────────────────┘
```

- Left stripe: 4px, red for quick_pick, grey for manual
- Numbers: Courier 600, 24-28px circles, primary border
- Strong number: gold circle, separated visually
- Card: rounded-2xl, shadow-sm (light), border (dark)
- Pin: star icon top-right if isPinned

### Source Tracking

Track `lastAction` in BuildScreen via a ref:
- Set to `'quick_pick'` when Quick Pick is tapped
- Set to `'manual'` when `toggleNumber` or `selectStrong` is called
- Read on save to determine source

### Save Flow

```
User taps Save →
  1. Build LottoSet from hook state + source
  2. addSet(lottoSet) → Zustand persist → AsyncStorage
  3. Haptics.notificationAsync(Success)
  4. clear() → reset grid
  5. If !hasSeenGuruNudge → show nudge
  6. Background: insert to Supabase (fire-and-forget)
```

### Supabase Background Insert

```typescript
// Non-blocking insert, maps camelCase → snake_case
const insertToSupabase = async (lottoSet: LottoSet) => {
  try {
    await supabase.from('sets').insert({
      id: lottoSet.id,
      user_id: lottoSet.userId,
      numbers: lottoSet.numbers,
      strong_number: lottoSet.strongNumber,
      set_size: lottoSet.setSize,
      is_double_lotto: lottoSet.isDoubleLotto,
      is_pinned: lottoSet.isPinned,
      source: lottoSet.source,
      filter_config: lottoSet.filterConfig,
      created_at: lottoSet.createdAt,
    });
  } catch (e) {
    console.warn('[setStore] Supabase insert failed:', e);
  }
};
```

### FlashList Pattern

```typescript
import { FlashList } from '@shopify/flash-list';

// Sort: pinned first, then by createdAt desc
const sortedSets = useMemo(() => {
  return [...sets].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}, [sets]);

<FlashList
  data={sortedSets}
  renderItem={({ item }) => <SetCard set={item} />}
  estimatedItemSize={120}
  keyExtractor={(item) => item.id}
  contentContainerStyle={{ padding: 16 }}
  ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
  ListEmptyComponent={<EmptyState />}
/>
```

### Date Formatting

Use `Intl.DateTimeFormat` for locale-aware date display:
```typescript
const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso));
```

### What This Story Does NOT Do

- Does NOT implement pin/delete/clear management (Story 2.5)
- Does NOT implement Smart Pick / Guru Pick (Story 6.x)
- Does NOT implement set limits or Pro gating (Story 9.x)
- Does NOT implement cloud sync (Epic 8)
- Does NOT implement Double Lotto toggle (future story)
- Does NOT implement match reveal on set cards (Story 4.x)

### Previous Story Intelligence (Stories 2.1-2.3)

**From Story 2.1:**
- NumberCell: Courier 600, spring animation, haptics, dynamic sizing
- `jest.setup.js` mocks reanimated + worklets

**From Story 2.2:**
- `ValidSetSize` type exported from useSetBuilder.ts
- SetSizePicker + CombinationBadge in BuildScreen

**From Story 2.3:**
- `applyQuickPick` in useSetBuilder, `generateQuickPick` pure function
- QuickPickButton in BuildScreen with stagger animation
- `hasSeenQuickPickPrompt` pattern in UI store — follow same pattern for `hasSeenGuruNudge`
- `expo-haptics` already imported in buildScreen.tsx

**Code review patterns:**
- Type narrowing with union types
- Runtime guards for invalid values
- `py-2` padding on pressable elements
- Haptics wrapped in try-catch
- setTimeout cleanup on unmount

### Architecture Compliance

- **One Zustand store per feature:** `useSetStore` for sets, separate from `useUIStore`
- **Persist key:** `'sets-storage'` per architecture doc
- **FlashList:** Required for My Sets list per architecture
- **camelCase in TS, snake_case in DB:** Map at query boundary in Supabase insert
- **Result type:** Not needed for store actions (they're synchronous state updates)
- **LottoSet type:** Import from `lib/types.ts`, do NOT duplicate

### References

- [Source: epics.md#Story 2.4] — Full acceptance criteria
- [Source: prd.md#FR13-FR17] — Save, view, pin, delete, offline access
- [Source: architecture.md#Zustand Store Structure] — Store pattern with persist
- [Source: architecture.md#Feature Module Structure] — setStore.ts, setCard.tsx locations
- [Source: ux-design-specification.md#Set Card Spec] — Card anatomy, accent stripe, Courier 600
- [Source: lib/types.ts] — LottoSet interface, SetSource type

## Dev Agent Record

### Agent Model Used

### Debug Log References

### Completion Notes List

### File List
