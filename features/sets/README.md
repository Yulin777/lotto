# features/sets

Home/Build screen, Quick Pick, Expert Pick (smart filters), My Sets.

- `buildScreen.tsx`: number grid (1–37, forced LTR), strong number (1–7), sum hint (`sumRangeHint.ts`, shown for 6-number sets once all 6 are picked), prize card on top.
- Quick Pick (`quickPick.ts`) fills the grid using crypto randomness (`expo-crypto` `getRandomValues` with rejection sampling, `secureRandomInt`; #66, 2026-12-30); the user saves with Save Set / "Lock In Before Draw" (draw days).
- Expert Pick (`app/modal/guruPick.tsx`, `filterEngine.ts`): needs at least one active filter. "Avoid Past Winners" rejects exact past winning combinations from the latest 50 draws.
- Sets are stored locally in `setStore.ts` (`sets-storage`) and synced to Supabase by `useSyncSets.ts`.
- My Sets shows saved sets and match results via `features/reveal`.

Limits: Expert Pick generate buttons stay disabled until a filter is on.
- Expert Pick generation state lives in `useGuruGeneration.ts` (one set with a number-by-number reveal, or twenty for the bulk review), including the localized engine errors; the modal keeps the filter cards and the buttons (2026-12-31, #96).
- The ten Expert Pick filter cards render from `components/guruFilterCards.tsx`, which holds the single `config` subscription; the modal no longer selects eleven store slices (2026-12-31, #96).
- Expert Pick weighs its filters against the last 500 draws (`useDrawHistory`) and says so under the counter, instead of using the results screen's 50-draw window (2026-12-31, #65).
