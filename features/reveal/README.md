# features/reveal

Match results for saved sets.

- Percentile values live in `lib/percentile.ts`, shared with `computeMatches` so the reveal text and the stored `matches.percentile` cannot drift (#87, 2026-12-30).
- Matches are computed on the server (`supabase/functions/computeMatches`) and read from `matches`.
- `useLatestMatches.ts` returns the latest match per set. Unrevealed matches show `preRevealCard`; tapping reveals (`revealCard`), then `postRevealCard` shows e.g. "5/6 + Strong - Better than 99.999%".
- Unused `useMatches.ts` and `usePendingMatches.ts` were deleted (#60, 2026-12-30); `persistBuster` bumped to `2026-12-30-drop-unused-hooks`.
