# Story 5.3: Results Drop Animation

Status: done

## Story

As a user,
I want the winning numbers to animate in dramatically when results arrive,
So that the moment of results feels special and exciting.

## Acceptance Criteria

1. **AC1:** When new draw results have arrived (fresh draw detected via TanStack Query refetch) and user is on or navigates to the Results screen, winning numbers animate in via Results Drop: ball-by-ball, one every ~400ms
2. **AC2:** Each number drops/bounces into position using choreographed timing (`withDelay` + `withTiming`, NOT spring)
3. **AC3:** After all 6 numbers + Strong Number land: confetti burst — small colored particles (primary red `#DC2626`, gold `#F59E0B`, white), bursting from center, fading out over ~1.5s, light density (not overwhelming)
4. **AC4:** Haptic pulse fires as each number lands (Light impact via `expo-haptics`)
5. **AC5:** Results Drop plays only once per draw, tracked in Zustand UI store as `lastResultsDropDrawNumber`. If current draw matches stored value → show static results. Otherwise → play animation and update stored value.
6. **AC6:** Animation inserted at the insertion point prepared in Story 3.5 (line ~106 in `resultsScreen.tsx`)
7. **AC7:** If Reduce Motion enabled: numbers appear instantly in final position, no drop animation, no confetti
8. **AC8:** Tests verify: first visit to Results after new draw triggers animation flag in Zustand, second visit shows static results (no replay)

## Tasks / Subtasks

- [x] Task 1: Add `lastResultsDropDrawNumber` to uiStore (AC: #5)
- [x] Task 2: Create ResultsDropCard animated component (AC: #1, #2, #4, #7)
- [x] Task 3: Create ConfettiBurst component (AC: #3, #7)
- [x] Task 4: Integrate into resultsScreen.tsx at insertion point (AC: #6, #5)
- [x] Task 5: Write tests (AC: #8)
- [x] Task 6: Verify — tsc + jest

## Dev Notes

### Animation Choreography

Use `withDelay` + `withTiming` (never spring) for the drop sequence. Each ball starts above its final position (translateY: -30) with opacity 0, then animates to translateY: 0, opacity: 1. Stagger at ~400ms intervals. After all 7 balls land, trigger confetti.

Timing breakdown:
- Balls 1-6 (regular numbers): delay = `i * 400`ms, duration ~300ms ease-out
- Ball 7 (Strong Number): delay = `6 * 400`ms, duration ~300ms
- Confetti: starts at `7 * 400`ms = 2800ms, fades over 1500ms
- Total sequence: ~4.3s

### Component Architecture

Follow the `NumberBall` pattern from `revealCard.tsx` — extract each ball as a memoized child component that owns its own `useSharedValue` for opacity/translateY. This avoids hooks-in-loop violations.

```
ResultsDropCard (wrapper, owns choreography timing)
├── DropBall (×6, regular numbers — memoized, owns shared values)
├── DropBall (×1, strong number — gold variant)
└── ConfettiBurst (triggered after all balls land)
```

### Confetti Implementation

Create a lightweight confetti component using Reanimated. Generate ~20-30 small particles (4-6px circles) at the center of the number row. Each particle:
- Random angle (0-360°) and velocity
- Colors: cycle through `['#DC2626', '#F59E0B', '#FFFFFF']`
- Animate outward with gravity (translateX/Y) + fade opacity over ~1.5s
- Use `useSharedValue` per particle for position and opacity

Keep it simple — no external confetti libraries. The density should be light (not overwhelming).

### Reduce Motion

When `useReducedMotion()` returns true:
- Skip all animations — render balls immediately at final position (opacity 1, translateY 0)
- Skip confetti entirely
- Skip haptics
- Still update `lastResultsDropDrawNumber` in store

### Once-Per-Draw Tracking

In `resultsScreen.tsx`, compare `latestDraw.drawNumber` against `uiStore.lastResultsDropDrawNumber`:
- If different → render `ResultsDropCard` (animated), call `setLastResultsDropDrawNumber(drawNumber)` immediately
- If same → render static `DrawCard` (existing component, no animation)

### File Locations

| File | Purpose |
|------|---------|
| `features/ui/uiStore.ts` | Add `lastResultsDropDrawNumber: number \| null` + setter (MODIFY) |
| `features/results/components/resultsDropCard.tsx` | Animated draw card with drop choreography (NEW) |
| `features/results/components/confettiBurst.tsx` | Confetti particle system (NEW) |
| `features/results/components/resultsDropCard.spec.tsx` | Tests (NEW) |
| `features/results/resultsScreen.tsx` | Wire up at insertion point (MODIFY) |

### Existing Patterns to Reuse

- **`revealCard.tsx`**: NumberBall pattern — memoized child owning shared values, `withDelay` choreography, haptic on each reveal, reduce motion support
- **`pulsingPlaceholder.tsx`**: `useSharedValue` + `useAnimatedStyle` + `withRepeat` pattern
- **`drawCard.tsx`**: `ResultBall` sub-component for circle styling (34px, Courier 600) — reuse or match its visual style
- **`drawDayBanner.tsx`**: Animation driven by props, no early `return null` — let animation drive visibility

### Previous Story Learnings (from Epic 4 & 5)

- Extract animated children as memoized components to avoid hooks-in-loop violation (React Rules of Hooks)
- Use `type SharedValue` import from `react-native-reanimated` (not `Animated.SharedValue`)
- Track all setTimeout IDs for cleanup on unmount
- Fire completion callbacks in cleanup (useEffect return) to prevent stuck states
- `cancelAnimation()` + `withTiming(target)` for clean animation teardown
- Haptics wrapped in try/catch (no-op on simulator)
- Mock `expo-haptics` and `react-native-reanimated` in tests (mocks already in `jest.setup.js`)
- `withDelay` mock already added: `withDelay: (_delay, animation) => animation`

### Testing Approach

Focus tests on the once-per-draw logic (AC8):
1. Render ResultsDropCard with a draw — verify it calls `setLastResultsDropDrawNumber`
2. Render with same drawNumber already in store — verify static DrawCard renders instead
3. Verify reduce motion skips animation (balls at final position immediately)

Mock Reanimated animations (already set up in jest.setup.js). Don't test animation frame-by-frame — test the orchestration logic and state management.

### References

- [Source: epics.md#Story 5.3] — full AC spec
- [Source: ux-design-specification.md#Animation Priority Tiers] — P0 ship-blocking, choreographed timing
- [Source: architecture.md#Presentation Layer] — animation state machines as pure functions driving worklets

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6
