# features/reveal

Match results for saved sets.

- Matches are computed on the server (`supabase/functions/computeMatches`) and read from `matches`.
- `useLatestMatches.ts` returns the latest match per set. Unrevealed matches show `preRevealCard`; tapping reveals (`revealCard`), then `postRevealCard` shows e.g. "5/6 + Strong - Better than 99.999%".
