# Story 2.5: Clear, Pin, Delete & Empty State

Status: done

## Story

As a user,
I want to manage my sets — clear the grid, pin favorites, and delete sets I don't want,
So that I stay organized and my best sets are always at the top.

## Acceptance Criteria

1. **AC1:** Tapping Clear on the Build screen resets all number selections, Strong Number, and set size to default (6) with no confirmation (FR9, UX-DR28)
2. **AC2:** Long-pressing a set card in My Sets reveals a context menu with Pin/Unpin and Delete options (UX spec: "Long press -> context menu (pin/delete)")
3. **AC3:** Selecting Pin from context menu toggles `isPinned` in Zustand setStore, fires haptic light feedback, and the set reorders to top (pinned first) (FR15)
4. **AC4:** Pin state change is synced to Supabase `sets` table via background mutation (fire-and-forget, non-blocking) (FR18 prep)
5. **AC5:** Selecting Delete from context menu opens a confirmation bottom sheet: "Delete? Can't be undone" with red Delete button and Cancel (FR16, UX-DR28)
6. **AC6:** Confirming delete removes the set from Zustand setStore, fires haptic medium feedback, and the FlashList updates immediately
7. **AC7:** Deleted set is also removed from Supabase `sets` table via background mutation (fire-and-forget, non-blocking)
8. **AC8:** Cancelling the delete bottom sheet dismisses it with no action
9. **AC9:** When no saved sets exist, the empty state displays a friendly icon + "Tap Quick Pick to generate your first set" + CTA button that navigates to Build tab (FR22, UX-DR27)
10. **AC10:** Pin indicator (filled star icon) appears on pinned set cards; unpinned cards show no star (existing behavior verified)
11. **AC11:** All haptic feedback follows the project haptic language: light tap for pin, medium impact for delete confirmation, success for save (UX-DR15)
12. **AC12:** Tests verify: Clear resets all state, togglePin flips isPinned, removeSet removes by id, delete confirmation flow, pin/unpin context menu actions

## Tasks / Subtasks

- [ ] Task 1: Add Clear button to BuildScreen (AC: #1, #12)
  - [ ] 1.1 Create `features/sets/components/clearButton.tsx` — tertiary style button (surface fill, border, smaller text), text "Clear", disabled when no selections exist
  - [ ] 1.2 Position Clear button on the Build screen header row (top-right area, next to the counter)
  - [ ] 1.3 On press: call `clear()` from `useSetBuilder` hook which resets numbers, strong number
  - [ ] 1.4 Also call `changeSetSize(6)` to reset set size to default
  - [ ] 1.5 No confirmation needed (UX-DR28: clear grid has no confirmation)
  - [ ] 1.6 No haptic on clear (it's a lightweight, non-destructive reset)

- [ ] Task 2: Create DeleteConfirmSheet component (AC: #5, #6, #7, #8)
  - [ ] 2.1 Create `features/sets/components/deleteConfirmSheet.tsx`
  - [ ] 2.2 Use React Native `Modal` with `transparent={true}` and `animationType="slide"` for bottom sheet behavior
  - [ ] 2.3 Sheet content: backdrop overlay (semi-transparent black), bottom-aligned card with rounded top corners (xl = 24px)
  - [ ] 2.4 Card layout: "Delete this set?" heading, "This can't be undone." body text, red Delete button (destructive style: text-only red, full-width), Cancel button (secondary style), padding `screenPadding` (16px)
  - [ ] 2.5 Props: `visible: boolean`, `onConfirm: () => void`, `onCancel: () => void`
  - [ ] 2.6 Delete button: `accessibilityRole="button"`, min 44px height
  - [ ] 2.7 Cancel button: `accessibilityRole="button"`, min 44px height
  - [ ] 2.8 Tapping backdrop dismisses (calls `onCancel`)

- [ ] Task 3: Add long-press context menu to SetCard (AC: #2, #3, #4, #6, #7, #11)
  - [ ] 3.1 Modify `features/sets/components/setCard.tsx` to accept `onTogglePin: (id: string) => void` and `onDelete: (id: string) => void` callback props
  - [ ] 3.2 Wrap the card's outer `View` in a `Pressable` with `onLongPress` handler
  - [ ] 3.3 On long press, show a context menu. Use React Native's built-in context menu pattern: a simple overlay/popover with two options rendered via state toggle
  - [ ] 3.4 Context menu options: Pin/Unpin (text toggles based on `set.isPinned`) with Star icon, Delete with Trash icon
  - [ ] 3.5 On Pin/Unpin: call `onTogglePin(set.id)`, dismiss menu, fire `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)`
  - [ ] 3.6 On Delete: call `onDelete(set.id)`, dismiss menu (the parent will show the confirmation sheet)
  - [ ] 3.7 Add haptic light tap on long-press trigger to signal context menu activation
  - [ ] 3.8 Add `accessibilityHint="Long press for options"` to the card Pressable

- [ ] Task 4: Wire pin and delete actions in MySetsScreen (AC: #2, #3, #4, #5, #6, #7, #8)
  - [ ] 4.1 Modify `features/sets/mySetsScreen.tsx`
  - [ ] 4.2 Import `useSetStore` actions: `togglePin`, `removeSet`
  - [ ] 4.3 Add state for delete confirmation: `deleteTargetId: string | null`
  - [ ] 4.4 Create `handleTogglePin(id: string)` — calls `togglePin(id)`, fires haptic light, calls `updatePinInSupabase(id, newPinState)` fire-and-forget
  - [ ] 4.5 Create `handleRequestDelete(id: string)` — sets `deleteTargetId` to show confirmation sheet
  - [ ] 4.6 Create `handleConfirmDelete()` — calls `removeSet(deleteTargetId)`, fires `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)`, calls `deleteFromSupabase(deleteTargetId)` fire-and-forget, clears `deleteTargetId`
  - [ ] 4.7 Create `handleCancelDelete()` — clears `deleteTargetId`
  - [ ] 4.8 Pass `onTogglePin` and `onDelete` to each `SetCard` in FlashList `renderItem`
  - [ ] 4.9 Render `DeleteConfirmSheet` with `visible={deleteTargetId !== null}`

- [ ] Task 5: Add Supabase sync helpers for pin and delete (AC: #4, #7)
  - [ ] 5.1 Add `updatePinInSupabase(id: string, isPinned: boolean)` to `features/sets/setStore.ts` (or a separate sync module)
  - [ ] 5.2 Implementation: `supabase.from('sets').update({ is_pinned: isPinned }).eq('id', id)` — fire-and-forget, catch and warn on error
  - [ ] 5.3 Add `deleteFromSupabase(id: string)` to `features/sets/setStore.ts`
  - [ ] 5.4 Implementation: `supabase.from('sets').delete().eq('id', id)` — fire-and-forget, catch and warn on error
  - [ ] 5.5 Both functions check for authenticated session first (same pattern as existing `insertToSupabase`)

- [ ] Task 6: Update barrel exports (AC: n/a)
  - [ ] 6.1 Export `ClearButton` and `DeleteConfirmSheet` from `features/sets/components/index.ts`

- [ ] Task 7: Write unit tests (AC: #12)
  - [ ] 7.1 `features/sets/components/clearButton.spec.tsx` — renders, disabled when no selections, calls clear callback on press
  - [ ] 7.2 `features/sets/components/deleteConfirmSheet.spec.tsx` — renders when visible, calls onConfirm on Delete press, calls onCancel on Cancel press, calls onCancel on backdrop press
  - [ ] 7.3 `features/sets/mySetsScreen.spec.tsx` — long-press triggers context menu, pin action calls togglePin, delete action opens confirmation sheet, confirm delete calls removeSet, cancel delete dismisses sheet, empty state shown when sets is empty
  - [ ] 7.4 Verify existing `setStore.spec.ts` covers: `removeSet` removes by id, `togglePin` flips `isPinned` (these tests should already exist from Story 2.4 — verify and add any missing cases)

- [ ] Task 8: Verify (AC: all)
  - [ ] 8.1 `npx tsc --noEmit` — clean
  - [ ] 8.2 `npx jest --passWithNoTests` — all pass

## Dev Notes

### CRITICAL: Existing Code to Modify

1. **`features/sets/buildScreen.tsx`** — Add Clear button to the header row. Currently the header has "Build Your Set" title and the selection counter. Add a Clear button (tertiary style) that calls `clear()` + `changeSetSize(6)`. Position it between the title and counter, or replace the existing layout to fit cleanly.

2. **`features/sets/components/setCard.tsx`** — Add `onTogglePin` and `onDelete` callback props. Wrap content in `Pressable` with `onLongPress`. Add context menu state and rendering. The card currently renders as a plain `View` — it needs to become interactive.

3. **`features/sets/mySetsScreen.tsx`** — Wire up pin/delete actions. Add `DeleteConfirmSheet`. Pass callbacks to `SetCard`. Import `togglePin` and `removeSet` from setStore. Add Supabase sync calls.

4. **`features/sets/setStore.ts`** — Add `updatePinInSupabase` and `deleteFromSupabase` helper functions following the existing `insertToSupabase` pattern.

5. **`features/sets/components/index.ts`** — Add exports for new components.

### Context Menu Pattern

The UX spec says "Long press -> context menu (pin/delete)." Since there's no bottom sheet library installed and the project avoids adding unnecessary dependencies, implement the context menu as a lightweight overlay using React Native's `Modal` or an absolutely positioned View with state management.

Recommended approach — a simple overlay that appears near the card:

```typescript
// Inside SetCard component
const [menuVisible, setMenuVisible] = useState(false);

// On long press:
<Pressable
  onLongPress={() => {
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
    setMenuVisible(true);
  }}
  delayLongPress={400}
>
  {/* existing card content */}
</Pressable>

// Context menu overlay (Modal for simplicity):
<Modal transparent visible={menuVisible} animationType="fade" onRequestClose={() => setMenuVisible(false)}>
  <Pressable style={{ flex: 1 }} onPress={() => setMenuVisible(false)}>
    <View style={{ /* positioned menu card */ }}>
      <Pressable onPress={handlePin}>
        <Star size={18} /> <Text>{set.isPinned ? 'Unpin' : 'Pin'}</Text>
      </Pressable>
      <Pressable onPress={handleDelete}>
        <Trash2 size={18} /> <Text style={{ color: '#DC2626' }}>Delete</Text>
      </Pressable>
    </View>
  </Pressable>
</Modal>
```

### Delete Confirmation Bottom Sheet Pattern

Use React Native `Modal` with `animationType="slide"` for the bottom sheet. No third-party library needed.

```typescript
// features/sets/components/deleteConfirmSheet.tsx
interface DeleteConfirmSheetProps {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteConfirmSheet({ visible, onConfirm, onCancel }: DeleteConfirmSheetProps) {
  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onCancel}>
      {/* Backdrop */}
      <Pressable className="flex-1 bg-black/50" onPress={onCancel} />
      {/* Sheet */}
      <View className="bg-surface dark:bg-surface-dark rounded-t-3xl p-screenPadding pb-10">
        <Text className="text-heading text-text dark:text-text-dark text-center mb-2">
          Delete this set?
        </Text>
        <Text className="text-body text-textSecondary dark:text-textSecondary-dark text-center mb-6">
          This can't be undone.
        </Text>
        {/* Delete button — destructive style */}
        <Pressable
          accessibilityRole="button"
          onPress={onConfirm}
          className="items-center justify-center py-3 mb-3"
          style={{ minHeight: 48 }}
        >
          <Text className="text-body font-semibold text-primary dark:text-primary-dark">
            Delete
          </Text>
        </Pressable>
        {/* Cancel button — secondary style */}
        <Pressable
          accessibilityRole="button"
          onPress={onCancel}
          className="items-center justify-center py-3 bg-surface dark:bg-surfaceElevated-dark rounded-xl border border-border dark:border-border-dark"
          style={{ minHeight: 48 }}
        >
          <Text className="text-body font-semibold text-text dark:text-text-dark">
            Cancel
          </Text>
        </Pressable>
      </View>
    </Modal>
  );
}
```

### Clear Button Pattern

The Clear button follows the tertiary button style from the UX spec (surface fill, border, smaller text). Position it in the Build screen header area.

```typescript
// features/sets/components/clearButton.tsx
interface ClearButtonProps {
  onClear: () => void;
  disabled: boolean;
}

export function ClearButton({ onClear, disabled }: ClearButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onClear}
      disabled={disabled}
      className={`px-3 py-1.5 rounded-md border ${
        disabled
          ? 'border-border dark:border-border-dark opacity-40'
          : 'border-border dark:border-border-dark bg-surface dark:bg-surface-dark'
      }`}
      style={{ minHeight: 32 }}
    >
      <Text
        className={`text-caption font-medium ${
          disabled
            ? 'text-textMuted dark:text-textMuted-dark'
            : 'text-textSecondary dark:text-textSecondary-dark'
        }`}
      >
        Clear
      </Text>
    </Pressable>
  );
}
```

### Supabase Sync Pattern (Fire-and-Forget)

Follow the exact pattern established in `setStore.ts` by `insertToSupabase`:

```typescript
async function updatePinInSupabase(id: string, isPinned: boolean) {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      console.warn('[setStore] Supabase pin update skipped: no authenticated user');
      return;
    }
    const { error } = await supabase
      .from('sets')
      .update({ is_pinned: isPinned })
      .eq('id', id);
    if (error) console.warn('[setStore] Supabase pin update failed:', error.message);
  } catch (e) {
    console.warn('[setStore] Supabase pin update failed:', e);
  }
}

async function deleteFromSupabase(id: string) {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      console.warn('[setStore] Supabase delete skipped: no authenticated user');
      return;
    }
    const { error } = await supabase
      .from('sets')
      .delete()
      .eq('id', id);
    if (error) console.warn('[setStore] Supabase delete failed:', error.message);
  } catch (e) {
    console.warn('[setStore] Supabase delete failed:', e);
  }
}
```

### Haptic Feedback Map for This Story

| Action | Haptic | Rationale |
|--------|--------|-----------|
| Long-press card | `Light` | Acknowledges gesture |
| Pin/Unpin | `Light` | Lightweight toggle |
| Delete confirmed | `Medium` | Destructive action acknowledgement |
| Clear grid | None | Non-destructive, easily reversible |

### Lucide Icons Used

- `Star` (already imported in setCard.tsx) — for pin indicator and pin context menu option
- `Trash2` — for delete context menu option
- `Bookmark` (already in emptyState.tsx) — empty state icon
- `X` or `RotateCcw` — optional for clear button icon (or text-only is fine)

### FlashList v2 Considerations

FlashList v2.0.2 is installed. Key differences from v1:
- `estimatedItemSize` prop was **REMOVED** in v2 — do NOT pass it
- The current `mySetsScreen.tsx` does NOT pass `estimatedItemSize` (correct)
- Continue using `keyExtractor`, `renderItem`, `ItemSeparatorComponent`, `ListEmptyComponent` as-is

### What This Story Does NOT Do

- Does NOT implement swipe-to-delete gesture (considered but the epic spec says long-press context menu; swipe is for bulk review in Epic 6)
- Does NOT implement drag-to-reorder (Phase 2 per UX spec)
- Does NOT implement "Clear All Sets" action (not in the acceptance criteria; individual delete only)
- Does NOT implement set limits or Pro gating on delete (Story 9.x)
- Does NOT implement cloud sync reconciliation (Epic 8)
- Does NOT implement match reveal states on cards (Epic 4)
- Does NOT implement Guru Pick source badge (Epic 6)

### Previous Story Intelligence (Stories 2.1-2.4)

**From Story 2.1:**
- `useSetBuilder` hook has `clear()` action that resets `selectedNumbers` and `strongNumber`
- `changeSetSize()` is available on the hook
- `jest.setup.js` mocks reanimated + worklets
- NumberCell uses spring animation and haptics

**From Story 2.2:**
- `ValidSetSize` type: `6 | 8 | 10 | 12`
- `changeSetSize` trims excess selections if new size is smaller

**From Story 2.3:**
- `expo-haptics` already imported in `buildScreen.tsx`
- Haptics wrapped in try-catch pattern (follow this)
- `useUIStore` pattern for persistent UI state (hasSeenQuickPickPrompt, hasSeenGuruNudge)

**From Story 2.4:**
- `setStore.ts` already has `removeSet(id)` and `togglePin(id)` — these are ALREADY IMPLEMENTED
- `insertToSupabase` pattern for fire-and-forget sync — follow this pattern for pin/delete
- `setCard.tsx` already shows filled Star icon when `isPinned` is true
- `emptyState.tsx` already exists with CTA to Build tab
- `mySetsScreen.tsx` already sorts pinned first, then by date desc
- FlashList renders with `keyExtractor`, `ItemSeparatorComponent`
- Date formatting uses `Intl.DateTimeFormat`
- `expo-crypto` provides `randomUUID()` (imported as named from 'expo-crypto')

**Code patterns to follow:**
- Type narrowing with union types
- Runtime guards for invalid values
- `py-2` / `py-3` padding on pressable elements
- Haptics wrapped in try-catch
- `useColorScheme()` for dark mode detection in components
- `className` for NativeWind styles, `style` prop only for shadows and inline values
- `accessibilityRole="button"` on all interactive elements
- Minimum 44px touch targets via `minHeight: 44` or `minHeight: 48`

### Architecture Compliance

- **Zustand store already has actions:** `removeSet` and `togglePin` exist in `setStore.ts` — do NOT reimplement them
- **Supabase sync is fire-and-forget:** Local Zustand update first, then background sync (NFR8: <100ms local update)
- **camelCase in TS, snake_case in DB:** Map at query boundary (`is_pinned` in Supabase, `isPinned` in TypeScript)
- **No new dependencies:** Use React Native built-in `Modal` for confirmation sheet and context menu
- **Thin route files:** All logic stays in `features/sets/` — do not add logic to `app/(tabs)/my-sets.tsx`
- **Feature module boundary:** New components go in `features/sets/components/`
- **Button hierarchy:** Delete button is destructive (text-only red). Cancel is secondary. Clear is tertiary.
- **UX-DR28 (Confirmation patterns):** No confirmation for save or clear grid. Delete requires bottom sheet confirmation.
- **Error handling:** Supabase operations return Result-style patterns — catch errors, log warnings, never crash

### References

- [Source: epics.md#Story 2.5] — Full acceptance criteria
- [Source: prd.md#FR9, FR13-FR17, FR22] — Clear, save, view, pin, delete, offline, empty state
- [Source: architecture.md#Zustand Store Structure] — Store pattern with persist
- [Source: architecture.md#Feature Module Structure] — Component organization
- [Source: ux-design-specification.md#Set Card Spec] — "Long press -> context menu (pin/delete)"
- [Source: ux-design-specification.md#Confirmation Patterns] — Delete: bottom sheet, Clear: no confirmation
- [Source: ux-design-specification.md#Button Hierarchy] — Destructive: text-only red
- [Source: ux-design-specification.md#Empty States] — "Always show one clear action"
- [Source: ux-design-specification.md#Haptic Feedback] — Light tap for buttons, medium for actions
- [Source: features/sets/setStore.ts] — Existing removeSet, togglePin, insertToSupabase pattern
- [Source: features/sets/components/setCard.tsx] — Existing card with pin star
- [Source: features/sets/components/emptyState.tsx] — Existing empty state
- [Source: features/sets/mySetsScreen.tsx] — Existing FlashList with sorted sets

## Dev Agent Record

### Agent Model Used

### Debug Log References

### Completion Notes List

### File List
