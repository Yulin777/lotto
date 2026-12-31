# features/reveal

Match results for saved sets.

- Matches are computed on the server (`supabase/functions/computeMatches`) and read from `matches`.
- `useLatestMatches.ts` returns the latest match per set. Unrevealed matches show `preRevealCard`; tapping reveals (`revealCard`), then `postRevealCard` shows e.g. "5/6 + Strong - Better than 99.999%".
- Unused `useMatches.ts` and `usePendingMatches.ts` were deleted (#60, 2026-12-30); `persistBuster` bumped to `2026-12-30-drop-unused-hooks`.
- The pre-reveal card is one labelled button (`reveal.revealA11y` plus the tap hint), so a screen reader announces what pressing it does (2026-12-31, #92).
