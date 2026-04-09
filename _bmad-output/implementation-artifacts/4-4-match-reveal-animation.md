# Story 4.4: Match Reveal Animation

Status: done

## Story

As a user,
I want to tap my set and watch numbers light up one by one,
So that checking results feels like a ritual, not a data lookup.

## Acceptance Criteria

1. **AC1:** Reveal happens in-place on My Sets screen. Other set cards dim to 50% opacity during active reveal.
2. **AC2:** `features/reveal/revealStateMachine.ts` drives the sequence as a pure function state machine: idle -> expanding -> revealingNumbers -> pause -> revealingStrong -> summary -> done
3. **AC3:** Step 1: card expands in-place to reveal view, all numbers shown as grey circles (~300ms)
4. **AC4:** Step 2: numbers reveal left to right, one every ~500ms. Match = green (#22C55E) + medium haptic. Miss = grey, no haptic.
5. **AC5:** Step 3: after last regular number, dramatic pause (~800ms)
6. **AC6:** Step 4: Strong Number reveals. Match = gold (#F59E0B) + heavy haptic. Miss = grey + soft haptic.
7. **AC7:** Step 5: results summary fades in (~400ms): match count + percentile text
8. **AC8:** All timing uses `withDelay` + `withTiming` (choreographed, never spring)
9. **AC9:** If Reduce Motion enabled: skip to final state instantly
10. **AC10:** Screen reader announces each match: "Number 7, match!" via AccessibilityInfo.announceForAccessibility
11. **AC11:** After reveal completes, match is marked `revealed=true` in Supabase
12. **AC12:** Tests verify: state machine transitions, reduce motion skip, reveal card renders

## Tasks / Subtasks

- [ ] Task 1: Create revealStateMachine.ts (AC: #2)
  - [ ] 1.1 Define RevealPhase type and RevealState interface
  - [ ] 1.2 Implement `createInitialState(set, match)` and `advance(state)` pure functions
  - [ ] 1.3 Phases: idle -> expanding -> revealingNumbers (index 0..N-1) -> pause -> revealingStrong -> summary -> done

- [ ] Task 2: Create RevealCard component (AC: #3, #4, #5, #6, #7, #8, #9, #10)
  - [ ] 2.1 Create `features/reveal/components/revealCard.tsx`
  - [ ] 2.2 Choreographed Reanimated animations with withDelay + withTiming
  - [ ] 2.3 Green/grey fills based on match data, gold for strong number
  - [ ] 2.4 Haptic feedback at each reveal step
  - [ ] 2.5 Results summary with percentile text
  - [ ] 2.6 Reduce Motion: skip to final state instantly
  - [ ] 2.7 Accessibility announcements per match

- [ ] Task 3: Wire into MySetsScreen (AC: #1, #11)
  - [ ] 3.1 Replace handleReveal stub with state that tracks active reveal
  - [ ] 3.2 Dim other cards to 50% opacity during reveal
  - [ ] 3.3 Pass onRevealComplete callback to mark revealed in Supabase
  - [ ] 3.4 Invalidate matches query after reveal

- [ ] Task 4: Write tests (AC: #12)
  - [ ] 4.1 Create `features/reveal/revealStateMachine.spec.ts`
  - [ ] 4.2 Test all state transitions
  - [ ] 4.3 Create `features/reveal/components/revealCard.spec.tsx`
  - [ ] 4.4 Test reduce motion renders final state
  - [ ] 4.5 Verify existing tests still pass

- [ ] Task 5: Verify (AC: all)
  - [ ] 5.1 `npx tsc --noEmit` -- clean
  - [ ] 5.2 `npx jest` -- all tests pass

## Dev Notes

### Timing Constants

| Phase | Duration | Cumulative |
|-------|----------|-----------|
| Expand | 300ms | 300ms |
| Number reveal (x6) | 500ms each | 3300ms |
| Dramatic pause | 800ms | 4100ms |
| Strong reveal | 500ms | 4600ms |
| Summary fade | 400ms | 5000ms |

### Color Constants

- Match (green): #22C55E
- Miss (grey): #9CA3AF
- Strong match (gold): #F59E0B / #FBBF24 (dark)
- Strong miss (grey): #9CA3AF

### Haptic Map

- Tap to start: Light
- Number match: Medium
- Number miss: none
- Strong match: Heavy
- Strong miss: Light

### Existing Code

- `features/reveal/components/preRevealCard.tsx` -- Pre-reveal shimmer card
- `features/reveal/percentileLookup.ts` -- getPercentileText()
- `features/reveal/usePendingMatches.ts` -- Batch match fetcher
- `features/sets/components/setCard.tsx` -- Renders PreRevealCard when pendingMatch exists
- `features/sets/mySetsScreen.tsx` -- handleReveal stub ready to implement

### File Locations

| File | Purpose |
|------|---------|
| `features/reveal/revealStateMachine.ts` | Pure state machine (NEW) |
| `features/reveal/components/revealCard.tsx` | Reveal animation component (NEW) |
| `features/reveal/revealStateMachine.spec.ts` | State machine tests (NEW) |
| `features/reveal/components/revealCard.spec.tsx` | Reveal card tests (NEW) |
| `features/sets/mySetsScreen.tsx` | Wire reveal handler (MODIFY) |
| `jest.setup.js` | Add withDelay mock if needed (MODIFY) |

### What This Story Does NOT Do

- Does NOT implement post-reveal CTA buttons (Story 4.5)
- Does NOT implement "Refine filters" / "Build new set" navigation (Story 4.5)
- Does NOT add screen flash effect for strong number match (deferred to polish)

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6

### Debug Log References

### Completion Notes List

### File List
