# features/sets

Home/Build screen, Quick Pick, Expert Pick (smart filters), My Sets.

- `buildScreen.tsx`: number grid (1–37, forced LTR), strong number (1–7), sum hint (`sumRangeHint.ts`, shown for 6-number sets once all 6 are picked), prize card on top.
- Quick Pick (`quickPick.ts`) fills the grid using crypto randomness (`expo-crypto` `getRandomValues` with rejection sampling, `secureRandomInt`; #66, 2026-12-30); the user saves with Save Set / "Lock In Before Draw" (draw days).
- Expert Pick (`app/modal/guruPick.tsx`, `filterEngine.ts`): needs at least one active filter. "Avoid Past Winners" rejects exact past winning combinations from the latest 50 draws.
- Sets are stored locally in `setStore.ts` (`sets-storage`) and synced to Supabase by `useSyncSets.ts`.
- My Sets shows saved sets and match results via `features/reveal`.

Limits: Expert Pick generate buttons stay disabled until a filter is on.
- Network writes for sets live in `setRepository.ts` (`insertSetRemote`, `updatePinRemote`, `deleteSetRemote`), which return a result instead of logging inside the store; `setStore.ts` is local state plus the tombstone list (2026-12-31, #103).
- Pin and delete are `useMutation` hooks (`useSetMutations.ts`): the store updates first, a failed write rolls the store back and shows an error, and the tombstone-based sync engine in `useSyncSets` is left alone (2026-12-31, #101).
