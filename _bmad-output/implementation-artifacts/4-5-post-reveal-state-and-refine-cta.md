# Story 4.5: Post-Reveal State & Refine CTA

Status: done

## Story

As a user,
I want to see my results and have a clear next step after revealing,
So that I'm motivated to refine my strategy.

## Acceptance Criteria

1. **AC1:** After reveal animation completes, `revealed: true` is updated in Supabase (already done in 4.4)
2. **AC2:** Other set cards restore to full opacity after reveal (already done in 4.4)
3. **AC3:** Set card in My Sets shows persistent revealed state: green/grey circles + Strong gold/grey + match count + percentile
4. **AC4:** Ranking text: 24px bold, centered, surfaceElevated background
5. **AC5:** Post-reveal CTA: Guru Pick source → "Refine Your Filters", Quick Pick/Manual → "Build a New Set"
6. **AC6:** CTA navigates to Build tab (index route)
7. **AC7:** User can tap another unrevealed set to start new reveal after one finishes
8. **AC8:** Revealed sets remain in My Sets with match data visible permanently
9. **AC9:** Tests verify post-reveal rendering and CTA

## Tasks / Subtasks

- [ ] Task 1: Create useLatestMatches hook to fetch both revealed and unrevealed matches
- [ ] Task 2: Create PostRevealCard component showing match results + CTA
- [ ] Task 3: Update SetCard to render PostRevealCard for revealed matches
- [ ] Task 4: Update MySetsScreen to use useLatestMatches
- [ ] Task 5: Write tests
- [ ] Task 6: Verify -- tsc + jest

## Dev Notes

### Key Changes

- Replace `usePendingMatches` (revealed=false only) with `useLatestMatches` (most recent match per set, any revealed status)
- SetCard needs 3 states: normal (no match), pre-reveal (match.revealed=false), post-reveal (match.revealed=true)
- PostRevealCard: static layout, no animation, shows final match results

### File Locations

| File | Purpose |
|------|---------|
| `features/reveal/useLatestMatches.ts` | Fetch latest match per set (NEW) |
| `features/reveal/components/postRevealCard.tsx` | Post-reveal display + CTA (NEW) |
| `features/reveal/components/postRevealCard.spec.tsx` | Tests (NEW) |
| `features/sets/components/setCard.tsx` | Add post-reveal rendering (MODIFY) |
| `features/sets/mySetsScreen.tsx` | Use useLatestMatches (MODIFY) |

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6
