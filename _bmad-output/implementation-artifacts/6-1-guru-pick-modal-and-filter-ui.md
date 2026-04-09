# Story 6.1: Guru Pick Modal & Filter UI

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a strategist,
I want to open a full-screen dark modal with smart filter controls,
So that configuring my strategy feels like activating superpowers.

## Acceptance Criteria

1. **AC1:** Tapping Guru Pick on the Build screen opens `app/modal/guruPick.tsx` as a full-screen Expo Router modal (`presentation: 'modal'`), sliding up from bottom
2. **AC2:** Modal uses forced dark theme (`#08080E` background) regardless of user's theme setting
3. **AC3:** Modal header shows "Guru Pick" in solid purple (`#7C3AED`) text, X button top-start to close (dismisses modal via `router.back()`). Gradient text deferred — no `@react-native-masked-view/masked-view` dependency.
4. **AC4:** 7 filter cards displayed with comfortable spacing, each showing display name, description, and control:
   - "Frequency Bias" / "Favor numbers drawn frequently — or those due for a comeback" / toggle + slider (cold ↔ hot, range -1 to 1, default 0 when enabled)
   - "Overdue Priority" / "Boost numbers that haven't appeared recently" / toggle + intensity slider (0-1, default 0.5 when enabled)
   - "Pair Synergy" / "Include number pairs that historically appear together" / toggle
   - "Balance: Odd/Even" / "Control the odd-to-even ratio in your set" / preset selector (auto/3:3/4:2)
   - "Balance: High/Low" / "Control the split between high (19-37) and low (1-18)" / preset selector (auto/3:3/4:2)
   - "Sum Zone" / "Target the statistical sweet spot for number totals" / toggle + two stacked sliders (min: 50-200, max: 50-200, defaults 100/130 when enabled)
   - "Prime Bias" / "Favor prime numbers in your set" / toggle
5. **AC5:** Each filter card: off state (grey toggle/muted), on state (purple glow + ⚡ lightning emoji accent)
6. **AC6:** Star counter at top: "0 Improvements Applied" → updates as filters toggle ("3 Improvements Applied"). Each star scales up with spring animation when a filter is applied.
7. **AC7:** No Generate buttons in this story — generation logic and buttons are deferred to Story 6.2. The modal focuses purely on filter configuration.
8. **AC8:** Filter config stored in Zustand `filterStore` (key: `'filter-storage'`, persisted to AsyncStorage)
9. **AC9:** `FilterConfig` type defined in `features/sets/types.ts`
10. **AC10:** If `useEntitlements` reports `canSmartPick=false`, modal shows inline gate text: "You've used 3/3 Guru Picks this week. Unlock unlimited with Pro." with upgrade CTA. Gate logic is a UI placeholder — `useEntitlements` doesn't exist yet (Epic 9). Wire a `canSmartPick: true` stub for now.
11. **AC11:** Build screen gets a "Guru Pick" button (secondary style with purple border) placed side-by-side with Quick Pick in a horizontal row, opening the modal via `router.push('/modal/guruPick')`
12. **AC12:** If Reduce Motion is enabled, star counter appears instantly without spring animation
13. **AC13:** All interactive elements have minimum 44x44pt touch targets
14. **AC14:** `accessibilityRole="button"` on all toggles and interactive elements; `accessibilityLabel` describing state (e.g., "Frequency Bias filter, off")

## Tasks / Subtasks

- [ ] Task 1: Create `FilterConfig` type, `getActiveFilterCount`, and `filterStore` (AC: #8, #9)
  - [ ] 1.1 Define `FilterConfig`, `DEFAULT_FILTER_CONFIG`, and `getActiveFilterCount()` in `features/sets/types.ts`
  - [ ] 1.2 Create `features/sets/filterStore.ts` with Zustand persist
  - [ ] 1.3 Write `filterStore.spec.ts` — toggle each filter, verify config shape, verify persist key, verify `getActiveFilterCount` counts correctly
- [ ] Task 2: Create filter card components (AC: #4, #5, #13, #14)
  - [ ] 2.1 Create `features/sets/components/filterCard.tsx` — wrapper with name, description, on/off glow
  - [ ] 2.2 Create toggle+slider filter variant (Frequency Bias, Overdue intensity, Sum Zone min/max stacked sliders)
  - [ ] 2.3 Create toggle filter variant (Pair Synergy, Prime Bias)
  - [ ] 2.4 Create preset selector variant (Odd/Even, High/Low)
- [ ] Task 3: Create star counter component (AC: #6, #12)
  - [ ] 3.1 `features/sets/components/starCounter.tsx` — uses `getActiveFilterCount(config)`, spring animation per star
- [ ] Task 4: Build Guru Pick modal screen (AC: #1, #2, #3, #7, #10)
  - [ ] 4.1 Replace placeholder in `app/modal/guruPick.tsx` — forced dark background, solid purple title, X close
  - [ ] 4.2 ScrollView with 7 filter cards reading/writing filterStore
  - [ ] 4.3 Inline gate UI placeholder (stub `canSmartPick: true`)
  - [ ] 4.4 Verify `presentation: 'modal'` is configured in modal `_layout.tsx` or screen options
- [ ] Task 5: Add Guru Pick button to Build screen (AC: #11)
  - [ ] 5.1 Refactor to side-by-side row: Quick Pick + Guru Pick in `buildScreen.tsx`, add `router` import
- [ ] Task 6: Write tests (AC: #8, #6, #1, #11)
  - [ ] 6.1 `filterStore.spec.ts` — all toggles, state shape, `getActiveFilterCount` edge cases
  - [ ] 6.2 `starCounter.spec.tsx` — count reflects active filters
  - [ ] 6.3 `guruPick.spec.tsx` — modal renders with header, filter cards, gate placeholder
  - [ ] 6.4 `guruPickButton.spec.tsx` — button renders, triggers `router.push`
- [ ] Task 7: Verify — tsc + jest pass

## Dev Notes

### FilterConfig Type

Define in `features/sets/types.ts` (new file — this feature directory doesn't have one yet):

```typescript
export interface FilterConfig {
  frequencyBias: {
    enabled: boolean;
    value: number;                        // -1 (cold) to 1 (hot)
  } | null;
  overduePriority: {
    enabled: boolean;
    intensity: number;                    // 0-1
  } | null;
  pairSynergy: boolean;
  oddEvenRatio: 'auto' | '3:3' | '4:2' | null;
  highLowBalance: 'auto' | '3:3' | '4:2' | null;
  sumRange: {
    enabled: boolean;
    min: number;
    max: number;
  } | null;
  primeBias: boolean;
}

export const DEFAULT_FILTER_CONFIG: FilterConfig = {
  frequencyBias: null,
  overduePriority: null,
  pairSynergy: false,
  oddEvenRatio: null,
  highLowBalance: null,
  sumRange: null,
  primeBias: false,
};

/** Pure function — not a store method. Import and call with config. */
export function getActiveFilterCount(config: FilterConfig): number {
  let count = 0;
  if (config.frequencyBias?.enabled) count++;
  if (config.overduePriority?.enabled) count++;
  if (config.pairSynergy) count++;
  if (config.oddEvenRatio !== null) count++;
  if (config.highLowBalance !== null) count++;
  if (config.sumRange?.enabled) count++;
  if (config.primeBias) count++;
  return count;
}
```

A filter counts as "active" (for star counter) when:
- `frequencyBias` !== null && `frequencyBias.enabled` === true
- `overduePriority` !== null && `overduePriority.enabled` === true
- `pairSynergy` === true
- `oddEvenRatio` !== null
- `highLowBalance` !== null
- `sumRange` !== null && `sumRange.enabled` === true
- `primeBias` === true

Use the pure function `getActiveFilterCount(config)` exported from `features/sets/types.ts` — do NOT put derived state in the Zustand store.

### filterStore

```typescript
// features/sets/filterStore.ts
interface FilterState {
  config: FilterConfig;
  setFrequencyBias: (value: { enabled: boolean; value: number } | null) => void;
  setOverduePriority: (value: { enabled: boolean; intensity: number } | null) => void;
  setPairSynergy: (enabled: boolean) => void;
  setOddEvenRatio: (value: 'auto' | '3:3' | '4:2' | null) => void;
  setHighLowBalance: (value: 'auto' | '3:3' | '4:2' | null) => void;
  setSumRange: (value: { enabled: boolean; min: number; max: number } | null) => void;
  setPrimeBias: (enabled: boolean) => void;
  resetFilters: () => void;
  // No activeFilterCount here — use getActiveFilterCount(config) pure function from types.ts
}
```

Persist key: `'filter-storage'`. Follow the same pattern as `setStore.ts` and `uiStore.ts` — Zustand `persist` with `createJSONStorage(() => AsyncStorage)`.

### Guru Pick Modal — Forced Dark Theme

The modal must use `#08080E` background regardless of the user's system or app theme. Do NOT use NativeWind `dark:` classes for this — hardcode the dark colors directly since the modal is always dark.

Use inline `style` for the background: `style={{ backgroundColor: '#08080E' }}` on the root `SafeAreaView`. All text inside the modal should use light colors (`#F0F0F5` for primary text, `#9CA3AF` for secondary, `#6B7280` for muted).

### Title Text

Use solid purple `#7C3AED` for the "Guru Pick" title text. Gradient text (purple → cyan via MaskedView) is deferred to avoid adding the `@react-native-masked-view/masked-view` dependency. Can be revisited in a polish pass.

### Filter Card Component Structure

```
features/sets/components/
  filterCard.tsx          — shared wrapper (name, description, glow border, ⚡ emoji)
  filterSlider.tsx        — toggle + slider control (Frequency Bias, Overdue intensity, Sum Zone min/max)
  filterToggle.tsx        — simple on/off toggle (Pair Synergy, Prime Bias)
  filterPreset.tsx        — preset pill selector (Odd/Even, High/Low)
  starCounter.tsx         — active filter count with animated stars
  starCounter.spec.tsx
  guruPickButton.tsx      — gradient-bordered button for Build screen
```

### Filter Card States

**Off state:**
- Card background: `#1C1C24` (surface-dark)
- Border: `#2D2D3A` (border-dark)
- Name text: `#9CA3AF`
- Description text: `#6B7280`
- Toggle/slider: muted grey

**On state:**
- Card background: `#1C1C24` with subtle purple glow border
- Border: `#7C3AED` at ~40% opacity (or use a purple shadow glow)
- Lightning emoji ⚡ appears next to filter name
- Name text: `#F0F0F5`
- Slider/toggle: purple accent `#7C3AED`

### Star Counter Animation

Use `withSpring` for each star — as a filter activates, a star icon scales from 0 to 1 with spring physics. If Reduce Motion is on, render stars at scale 1 immediately.

Stars can be `★` text characters or Lucide `Star` icons. Filled gold (`#F59E0B`) when active, grey when inactive. Max 7 stars (one per filter).

### Slider Implementation

React Native's built-in `Slider` component is available but limited in customization. For sliders:
- Use `@react-native-community/slider` (already part of Expo ecosystem, installable via `npx expo install @react-native-community/slider`)
- Tint color: `#7C3AED` (purple) when active, `#6B7280` when inactive
- Thumb: white circle

For the **Sum Zone range** (min and max), use two stacked sliders — one for min, one for max. Both use `@react-native-community/slider`. Label each slider ("Min" / "Max") with the current value displayed alongside. Clamp so min ≤ max (if user drags min above max, snap max up; if user drags max below min, snap min down). Default values when enabled: min=100, max=130.

### Existing Patterns to Reuse

- **`setStore.ts`**: Zustand persist pattern — copy the create/persist/createJSONStorage structure exactly
- **`uiStore.ts`**: Same persist pattern, same storage key namespace convention
- **`setSizePicker.tsx`**: Pill tab selector pattern — reuse for Odd/Even and High/Low preset selectors and Sum Zone presets
- **`numberCell.tsx`**: Touch target sizing (44x44pt) and `hitSlop` pattern
- **`buildScreen.tsx`**: Button layout pattern (Quick Pick → Guru Pick placement)
- **`saveButton.tsx`**: Button styling pattern (primary fill, disabled state)
- **Modal `_layout.tsx`**: Already configured with `Stack screenOptions={{ headerShown: false }}` — modal routing works. **Verify** that `presentation: 'modal'` is set (either in the modal `_layout.tsx` or in the parent `app/_layout.tsx` route definition for the modal group) so the modal slides up from bottom as expected.

### Build Screen Integration

Replace the current Quick Pick button section with a side-by-side row containing Quick Pick and Guru Pick in `buildScreen.tsx`:

```tsx
{/* Quick Pick + Guru Pick — side by side */}
<View className="flex-row mt-sectionGap px-screenPadding gap-3">
  <View className="flex-1">
    <QuickPickButton onQuickPick={handleQuickPick} disabled={isAnimating.current} />
  </View>
  <View className="flex-1">
    <Pressable
      onPress={() => router.push('/modal/guruPick')}
      className="h-touch items-center justify-center rounded-md"
      style={{
        borderWidth: 1.5,
        borderColor: '#7C3AED',
      }}
      accessibilityRole="button"
      accessibilityLabel="Open Guru Pick smart filters"
    >
      <Text style={{ color: '#7C3AED', fontWeight: '600', fontSize: 16 }}>
        Guru Pick
      </Text>
      <Text style={{ color: '#9CA3AF', fontSize: 12 }}>
        Smart Filters
      </Text>
    </Pressable>
  </View>
</View>
```

Import `router` from `expo-router` — it's NOT currently imported in `buildScreen.tsx`, so add it. The `QuickPickButton` component may need its `mx-screenPadding` padding removed since the parent row now handles horizontal padding — check the component and adjust accordingly.

### Gate UI Placeholder

At the top of the modal (below star counter), add a conditional gate block:

```tsx
{!canSmartPick && (
  <View style={{ ... }}>
    <Text>You've used 3/3 Guru Picks this week. Unlock unlimited with Pro.</Text>
    <Pressable onPress={() => router.push('/modal/upgrade')}>
      <Text>Upgrade to Pro</Text>
    </Pressable>
  </View>
)}
```

For now, hardcode `const canSmartPick = true;` at the top of the modal. Epic 9 will replace this with the real `useEntitlements` hook.

### ScrollView for Filter Cards

The 7 filter cards will likely extend below the fold on smaller devices (iPhone SE). Wrap the filter cards section in a `ScrollView`. Structure:

```
SafeAreaView (flex-1, bg #08080E)
├── Header (X button + "Guru Pick" title in solid purple)
├── Star Counter
├── Gate UI (conditional)
└── ScrollView (flex-1)
    ├── Filter Card × 7
    └── Bottom padding (safe area)
```

No bottom bar — Generate buttons are deferred to Story 6.2.

### Project Structure Notes

- `features/sets/types.ts` is a NEW file — the sets feature doesn't have a dedicated types file yet. `LottoSet` and `SetSource` are in `lib/types.ts` (shared). `FilterConfig` belongs in `features/sets/types.ts` because it's feature-specific (only used by sets/guru pick).
- `features/sets/filterStore.ts` is NEW
- `features/sets/filterStore.spec.ts` is NEW
- `features/sets/components/filterCard.tsx` is NEW
- `features/sets/components/filterSlider.tsx` is NEW
- `features/sets/components/filterToggle.tsx` is NEW
- `features/sets/components/filterPreset.tsx` is NEW
- `features/sets/components/starCounter.tsx` is NEW
- `features/sets/components/starCounter.spec.tsx` is NEW
- `features/sets/components/guruPickButton.tsx` is NEW
- `features/sets/components/guruPickButton.spec.tsx` is NEW
- `app/modal/guruPick.tsx` is MODIFIED (replace placeholder)
- `app/modal/guruPick.spec.tsx` is NEW
- `features/sets/buildScreen.tsx` is MODIFIED (side-by-side Quick Pick + Guru Pick)

### Previous Story Learnings (from Epics 1-5)

- Extract animated children as memoized components to avoid hooks-in-loop violation
- Use `type SharedValue` import from `react-native-reanimated` (not `Animated.SharedValue`)
- Haptics wrapped in try/catch (no-op on simulator)
- Mock `expo-haptics` and `react-native-reanimated` in tests (mocks already in `jest.setup.js`)
- `withDelay` mock already added: `withDelay: (_delay, animation) => animation`
- Follow the existing NativeWind class naming patterns from `tailwind.config.js`
- When using hardcoded colors (for forced dark modal), use inline `style` not NativeWind classes to avoid confusion with the theme system
- `router` from `expo-router` is NOT currently imported in `buildScreen.tsx` — must add import
- All Zustand stores follow the same pattern: `create<State>()(persist((set) => ({...}), { name: 'key', storage: createJSONStorage(() => AsyncStorage) }))`

### References

- [Source: epics.md#Story 6.1] — full AC spec
- [Source: ux-design-specification.md#The Guru Pick] — full experience mechanics and filter table
- [Source: ux-design-specification.md#Three Mode Shifts] — Normal → Guru Pick mode shift (dark modal)
- [Source: architecture.md#State Management Patterns] — Zustand persist pattern
- [Source: architecture.md#Feature Module Structure] — component organization
- [Source: architecture.md#Naming Patterns] — camelCase files, PascalCase components

## Dev Agent Record

### Agent Model Used

### Debug Log References

### Completion Notes List

### File List
