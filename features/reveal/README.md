# features/reveal

Match results for saved sets.

- Percentile values live in `lib/percentile.ts`, shared with `computeMatches` so the reveal text and the stored `matches.percentile` cannot drift (#87, 2026-12-30).
- Matches are computed on the server (`supabase/functions/computeMatches`) and read from `matches`. All match queries (latest-match read, mark-revealed write) live in `matchesRepository.ts` (#57).
- `useLatestMatches.ts` returns the latest match per set, read from the `matches_latest` view (`DISTINCT ON (set_id) ... ORDER BY set_id, draw_number DESC`, security invoker so RLS still applies) in chunks of 100 set ids (#91, 2026-12-30). A set skipped by the latest draw still shows the match it has instead of nothing. Unrevealed matches show `preRevealCard`; tapping reveals (`revealCard`), then `postRevealCard` shows e.g. "5/6 + Strong - Better than 99.999%".
- Unused `useMatches.ts` and `usePendingMatches.ts` were deleted (#60, 2026-12-30); `persistBuster` bumped to `2026-12-30-drop-unused-hooks`.
- The pre-reveal card is one labelled button (`reveal.revealA11y` plus the tap hint), so a screen reader announces what pressing it does (2026-12-31, #92).
