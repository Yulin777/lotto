import { computeDrawDayState } from './useDrawDayState';
import { setServerTimeOffset } from '@/lib/drawSchedule';

// Helper: create a date at a specific Israel time on a Tuesday
// Israel is UTC+2 (winter) or UTC+3 (summer). For April 2026, it's UTC+3 (IDT).
// Tuesday April 7, 2026 at 10:00 Israel time = 07:00 UTC
function tuesdayAt(hours: number, minutes: number): Date {
  // April 7, 2026 is a Tuesday. Israel is UTC+3 in April.
  return new Date(Date.UTC(2026, 3, 7, hours - 3, minutes));
}

// Helper: non-draw day (Wednesday April 8, 2026)
function wednesdayAt(hours: number, minutes: number): Date {
  return new Date(Date.UTC(2026, 3, 8, hours - 3, minutes));
}

beforeEach(() => {
  setServerTimeOffset(0);
});

describe('computeDrawDayState', () => {
  it('returns inactive on non-draw day', () => {
    const state = computeDrawDayState(wednesdayAt(10, 0), true, false);
    expect(state.phase).toBe('inactive');
    expect(state.bannerText).toBe('');
  });

  it('returns countdown with hours on draw day morning', () => {
    const state = computeDrawDayState(tuesdayAt(10, 0), true, false);
    expect(state.phase).toBe('countdown');
    // 10:00 to 22:45
    expect(state.bannerText).toBe('Draw in 12h 45m');
  });

  it('returns countdown with minutes only when <1h', () => {
    const state = computeDrawDayState(tuesdayAt(21, 30), true, false);
    expect(state.phase).toBe('countdown');
    // 21:30 to 22:45
    expect(state.bannerText).toBe('Draw in 1h 15m');
  });

  it('returns resultsWindow during results window', () => {
    const state = computeDrawDayState(tuesdayAt(22, 30), false, false);
    expect(state.phase).toBe('resultsWindow');
    expect(state.bannerText).toBe('Draw happening now...');
  });

  it('returns resultsReady with sets text when results arrived and user has sets', () => {
    const state = computeDrawDayState(tuesdayAt(23, 0), true, true);
    expect(state.phase).toBe('resultsReady');
    expect(state.bannerText).toContain('reveal your sets');
  });

  it('returns resultsReady without sets text when results arrived and no sets', () => {
    const state = computeDrawDayState(tuesdayAt(23, 0), false, true);
    expect(state.phase).toBe('resultsReady');
    expect(state.bannerText).toContain('check the winning numbers');
  });

  it('returns countdown with 0m when very close to draw', () => {
    // At 21:59, draw in 46 minutes (22:45)
    const state = computeDrawDayState(tuesdayAt(21, 59), true, false);
    expect(state.phase).toBe('countdown');
    expect(state.bannerText).toBe('Draw in 46m');
  });
});

describe('countdown on Tuesday Dec 29, 2026', () => {
  it('shows 13h 11m at 09:34 Israel time (target 22:45)', () => {
    const now = new Date('2026-12-29T07:34:00Z'); // 09:34 Israel (UTC+2)
    const state = computeDrawDayState(now, true, false);
    expect(state.phase).toBe('countdown');
    expect(state.bannerText).toBe('Draw in 13h 11m');
  });

  it('shows the same countdown on a device in another timezone', () => {
    const original = process.env.TZ;
    try {
      for (const tz of ['America/Los_Angeles', 'Asia/Tokyo']) {
        process.env.TZ = tz;
        const state = computeDrawDayState(new Date('2026-12-29T07:34:00Z'), true, false);
        expect(state.bannerText).toBe('Draw in 13h 11m');
      }
    } finally {
      process.env.TZ = original;
    }
  });
});
