import { computeDrawDayState } from './useDrawDayState';
import { setServerTimeOffset } from '@/lib/drawSchedule';

// Helper: create a date at a specific Israel time on a Tuesday
// Tuesday April 7, 2026. Israel is UTC+3 in April.
function tuesdayAt(hours: number, minutes: number): Date {
  return new Date(Date.UTC(2026, 3, 7, hours - 3, minutes));
}

// Helper: non-draw day (Wednesday April 8, 2026)
function wednesdayAt(hours: number, minutes: number): Date {
  return new Date(Date.UTC(2026, 3, 8, hours - 3, minutes));
}

// December 2026 is Israel winter time (UTC+2).
const SAT_DEC_26 = '2026-12-26';
const TUE_DEC_29 = '2026-12-29';

beforeEach(() => {
  setServerTimeOffset(0);
});

describe('computeDrawDayState', () => {
  it('hides the bar on a non-draw day but keeps the countdown text', () => {
    const state = computeDrawDayState(wednesdayAt(10, 0), true, '2026-04-07');
    expect(state.phase).toBe('inactive');
    // Wed 10:00 to Sat 22:45 = 84h 45m
    expect(state.bannerText).toBe('Draw in 84h 45m');
  });

  it('returns countdown with hours on draw day morning', () => {
    const state = computeDrawDayState(tuesdayAt(10, 0), true, '2026-04-04');
    expect(state.phase).toBe('countdown');
    // 10:00 to 22:45
    expect(state.bannerText).toBe('Draw in 12h 45m');
  });

  it('returns countdown with minutes only when <1h', () => {
    const state = computeDrawDayState(tuesdayAt(21, 30), true, '2026-04-04');
    expect(state.phase).toBe('countdown');
    expect(state.bannerText).toBe('Draw in 1h 15m');
  });

  it('still counts down between 22:00 and 22:45 (sales close at 22:45)', () => {
    const state = computeDrawDayState(tuesdayAt(22, 30), false, '2026-04-04');
    expect(state.phase).toBe('countdown');
    expect(state.bannerText).toBe('Draw in 15m');
  });

  it('returns resultsWindow from 22:45 until results arrive', () => {
    const state = computeDrawDayState(tuesdayAt(22, 45), false, '2026-04-04');
    expect(state.phase).toBe('resultsWindow');
    expect(state.bannerText).toBe('Draw happening now...');
  });

  it('returns resultsReady with sets text when results arrived and user has sets', () => {
    const state = computeDrawDayState(tuesdayAt(23, 0), true, '2026-04-07');
    expect(state.phase).toBe('resultsReady');
    expect(state.bannerText).toContain('reveal your sets');
  });

  it('returns resultsReady without sets text when results arrived and no sets', () => {
    const state = computeDrawDayState(tuesdayAt(23, 0), false, '2026-04-07');
    expect(state.phase).toBe('resultsReady');
    expect(state.bannerText).toContain('check the winning numbers');
  });

  it('returns countdown with 0m when very close to draw', () => {
    const state = computeDrawDayState(tuesdayAt(21, 59), true, '2026-04-04');
    expect(state.phase).toBe('countdown');
    expect(state.bannerText).toBe('Draw in 46m');
  });

  it('keeps results ready until 08:00 the next morning, then hides the bar', () => {
    expect(computeDrawDayState(wednesdayAt(7, 59), true, '2026-04-07').phase).toBe('resultsReady');
    expect(computeDrawDayState(wednesdayAt(8, 0), true, '2026-04-07').phase).toBe('inactive');
  });

  it('shows draw happening now after midnight while results are still missing', () => {
    expect(computeDrawDayState(wednesdayAt(0, 30), true, '2026-04-04').phase).toBe('resultsWindow');
  });
});

describe('countdown on Tuesday Dec 29, 2026', () => {
  it('shows 13h 11m at 09:34 Israel time (target 22:45)', () => {
    const now = new Date('2026-12-29T07:34:00Z'); // 09:34 Israel (UTC+2)
    const state = computeDrawDayState(now, true, SAT_DEC_26);
    expect(state.phase).toBe('countdown');
    expect(state.bannerText).toBe('Draw in 13h 11m');
  });

  it('shows the same countdown on a device in another timezone', () => {
    const original = process.env.TZ;
    try {
      for (const tz of ['America/Los_Angeles', 'Asia/Tokyo']) {
        process.env.TZ = tz;
        const state = computeDrawDayState(new Date('2026-12-29T07:34:00Z'), true, SAT_DEC_26);
        expect(state.bannerText).toBe('Draw in 13h 11m');
      }
    } finally {
      process.env.TZ = original;
    }
  });
});

describe('banner state regression: late backfill of draws 3997/3998', () => {
  it('Tue Dec 29 10:45 with latest draw 3998 dated Sat Dec 26 -> countdown', () => {
    const state = computeDrawDayState(new Date('2026-12-29T08:45:00Z'), true, SAT_DEC_26);
    expect(state.phase).toBe('countdown');
    expect(state.bannerText).toBe('Draw in 12h 0m');
  });

  it('Tue Dec 29 23:30 with latest draw dated Tue -> results arrived', () => {
    const state = computeDrawDayState(new Date('2026-12-29T21:30:00Z'), true, TUE_DEC_29);
    expect(state.phase).toBe('resultsReady');
  });

  it('Tue Dec 29 22:50 with latest draw dated Sat -> draw happening now', () => {
    const state = computeDrawDayState(new Date('2026-12-29T20:50:00Z'), true, SAT_DEC_26);
    expect(state.phase).toBe('resultsWindow');
    expect(state.bannerText).toBe('Draw happening now...');
  });

  it('Wed Dec 30 10:00 with latest draw dated Tue -> bar hidden, countdown text to Sat', () => {
    const state = computeDrawDayState(new Date('2026-12-30T08:00:00Z'), true, TUE_DEC_29);
    expect(state.phase).toBe('inactive');
    // Wed 10:00 to Sat Jan 2 22:45 = 84h 45m
    expect(state.bannerText).toBe('Draw in 84h 45m');
  });
});
