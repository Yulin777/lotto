# features/sets

Home/Build screen, Quick Pick, Expert Pick (smart filters), My Sets.

- `buildScreen.tsx`: number grid (1–37, forced LTR), strong number (1–7), sum hint (`sumRangeHint.ts`, shown for 6-number sets once all 6 are picked), prize card on top.
- Quick Pick (`quickPick.ts`) fills the grid using crypto randomness (`expo-crypto` `getRandomValues` with rejection sampling, `secureRandomInt`; #66, 2026-12-30); the user saves with Save Set / "Lock In Before Draw" (draw days).
- Expert Pick (`app/modal/guruPick.tsx`, `filterEngine.ts`): needs at least one active filter. Its filters (frequency, overdue, pairs, "Avoid Past Winners") use the full 6-of-37 history via `features/results/useFullDrawHistory.ts` (all `max_number = 37` draws, paged past the 1,000-row limit; #65, 2026-12-30). Pair and overdue weights are scaled to a 50-draw window so the longer history does not change their strength. `filterEngine.ts` keeps the generation loop and re-exports `filterStats.ts` (frequencies, overdue, co-occurrence, weighted select) and `filterPredicates.ts` (the acceptance rules), split out 2026-12-31 (#112).
- Sets are stored locally in `setStore.ts` (`sets-storage`) and synced to Supabase by `useSyncSets.ts`.
- My Sets shows saved sets and match results via `features/reveal`.

Limits: Expert Pick generate buttons stay disabled until a filter is on.
- Network writes for sets live in `setRepository.ts` (`insertSetRemote`, `updatePinRemote`, `deleteSetRemote`), which return a result instead of logging inside the store; `setStore.ts` is local state plus the tombstone list (2026-12-31, #103).
- Pin and delete are `useMutation` hooks (`useSetMutations.ts`): the store updates first, a failed write rolls the store back and shows an error, and the tombstone-based sync engine in `useSyncSets` is left alone (2026-12-31, #101).
- Quick Pick (`quickPick.ts`) fills the grid using crypto randomness (`expo-crypto` `getRandomValues` with rejection sampling, `secureRandomInt`; #66, 2026-12-30); the user saves with Save Set / "Lock In Before Draw" (draw days). The reveal timing and its running flag live in `hooks/useQuickPickAnimation.ts`: the flag is state so the button renders disabled while the numbers land, with a ref kept only as the synchronous re-entry guard (#97, 2026-12-30).
- Expert Pick (`app/modal/guruPick.tsx`, `filterEngine.ts`): needs at least one active filter. "Avoid Past Winners" rejects exact past winning combinations from the latest 50 draws.
- Expert Pick generation state lives in `useGuruGeneration.ts` (one set with a number-by-number reveal, or twenty for the bulk review), including the localized engine errors; the modal keeps the filter cards and the buttons (2026-12-31, #96).
- The ten Expert Pick filter cards render from `components/guruFilterCards.tsx`, which holds the single `config` subscription; the modal no longer selects eleven store slices (2026-12-31, #96).
- Filter sliders: `Slider` (one thumb) and `RangeSlider` (min/max pair) are DS primitives since DS-8 (#216, adopted as-is from `components/`; gesture core `SliderTrack`, filter switch `Toggle`); neither takes a mode flag. `components/guruFilterCards.tsx` injects the localized accessible names and wraps `onToggle` for the selection haptic (the DS owns no i18n/haptics).
- Set cards: `components/setCard.tsx` keeps the card body, the context menu and the reveal delegation; the source badge, pin marker and date live in `setCardHeader.tsx` (2026-12-31, #112).
- Bulk review cards: `components/swipeCard.tsx` composes `useSwipeCardAnimation` (`swipeCardGesture.ts`, pan + collapse), `SwipeCardHeader` and `SwipeCardNumbers` (2026-12-31, #112).
- Delete confirmation (`components/deleteConfirmSheet.tsx`) runs on the DS `Sheet` primitive (DS-7, #213) — first migrated modal shell; content and padding unchanged.
