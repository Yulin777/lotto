// Runs after the test framework is installed, so beforeEach exists here (#72 review).
// The app starts in Hebrew; the specs assert English unless they ask otherwise, and a
// reset per test stops a spec that switches language from leaking into the next one in
// the same file.
const { useUIStore } = require('@/features/ui/uiStore');

beforeEach(() => {
  useUIStore.setState({ language: 'en' });
});

// Pin the clock suite-wide (#299). Screens decide copy from useNow() — the results
// screen swaps its empty state for the draw-day placeholder on Tue/Sat — so a spec
// that asserts time-dependent copy without setting a clock used to pass or fail
// depending on the calendar day CI ran (#297 bit main on a Saturday). The default
// is a fixed non-draw Wednesday (2026-12-30 12:00 Israel), so a spec that does not
// care about the clock gets a stable result whatever day it runs.
//
// A spec where the clock is the subject overrides explicitly, in its own file:
// jest.requireActual for the real hook (lib/useNow.spec.ts), or its own
// jest.mock('@/lib/useNow', …) driven by setSystemTime
// (features/drawDay/components/prizeCard.spec.tsx,
// features/drawDay/drawDayClock.spec.tsx) or a fixed draw day
// (features/results/loadErrorRetry.spec.tsx). lib/fixedClockDefault.spec.ts pins
// this default so removing it fails a spec instead of silently unpinning the suite.
//
// Scope, stated once: this pins the useNow() path only. Code that reads
// `new Date()` directly (useDrawDayState, useOverdueData) still sees the real
// calendar, so a spec asserting copy from those still has to pin its own clock.
jest.mock('@/lib/useNow', () => ({ useNow: () => new Date('2026-12-30T10:00:00.000Z') }));
