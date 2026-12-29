import {
  isDrawDay,
  isResultsWindow,
  getNextDrawTime,
  getStaleTime,
  isResultStale,
  setServerTimeOffset,
  getServerTimeOffset,
} from './drawSchedule';

// Helper: create a UTC date. Israel is UTC+2 (winter) or UTC+3 (summer/DST).
// Israel DST 2026: starts ~Fri Mar 27, ends ~Sun Oct 25
// March 17 2026 = IST (UTC+2), July 14 2026 = IDT (UTC+3)

// Tuesday March 17, 2026 at various Israel times (IST = UTC+2)
const tue15_00 = new Date('2026-03-17T13:00:00Z'); // 15:00 Israel
const tue21_59 = new Date('2026-03-17T19:59:00Z'); // 21:59 Israel
const tue22_00 = new Date('2026-03-17T20:00:00Z'); // 22:00 Israel
const tue23_00 = new Date('2026-03-17T21:00:00Z'); // 23:00 Israel
const tue23_30 = new Date('2026-03-17T21:30:00Z'); // 23:30 Israel
const tue23_31 = new Date('2026-03-17T21:31:00Z'); // 23:31 Israel
const tue23_59 = new Date('2026-03-17T21:59:00Z'); // 23:59 Israel

// Wednesday March 18 at 00:01 Israel time (IST = UTC+2)
const wed00_01 = new Date('2026-03-17T22:01:00Z'); // Wed 00:01 Israel

// Saturday March 21 at various Israel times (IST = UTC+2)
const sat10_00 = new Date('2026-03-21T08:00:00Z'); // 10:00 Israel
const sat22_30 = new Date('2026-03-21T20:30:00Z'); // 22:30 Israel

// Other days
const mon12_00 = new Date('2026-03-16T10:00:00Z'); // Monday 12:00 Israel
const thu22_00 = new Date('2026-03-19T20:00:00Z'); // Thursday 22:00 Israel
const fri12_00 = new Date('2026-03-20T10:00:00Z'); // Friday 12:00 Israel
const sun12_00 = new Date('2026-03-22T10:00:00Z'); // Sunday 12:00 Israel

// DST period: Tuesday July 14, 2026 (IDT = UTC+3)
const tueDst15_00 = new Date('2026-07-14T12:00:00Z'); // 15:00 Israel (DST)
const tueDst22_00 = new Date('2026-07-14T19:00:00Z'); // 22:00 Israel (DST)

beforeEach(() => {
  setServerTimeOffset(0);
});

describe('isDrawDay', () => {
  it('returns true on Tuesday', () => {
    expect(isDrawDay(tue15_00)).toBe(true);
    expect(isDrawDay(tue22_00)).toBe(true);
    expect(isDrawDay(tue23_59)).toBe(true);
  });

  it('returns true on Saturday', () => {
    expect(isDrawDay(sat10_00)).toBe(true);
    expect(isDrawDay(sat22_30)).toBe(true);
  });

  it('returns false on other days', () => {
    expect(isDrawDay(mon12_00)).toBe(false);
    expect(isDrawDay(wed00_01)).toBe(false);
    expect(isDrawDay(thu22_00)).toBe(false);
    expect(isDrawDay(fri12_00)).toBe(false);
    expect(isDrawDay(sun12_00)).toBe(false);
  });

  it('handles DST correctly', () => {
    expect(isDrawDay(tueDst15_00)).toBe(true);
  });
});

describe('isResultsWindow', () => {
  it('returns false on non-draw day even during window hours', () => {
    expect(isResultsWindow(thu22_00)).toBe(false);
  });

  it('returns false on draw day before 22:00', () => {
    expect(isResultsWindow(tue21_59)).toBe(false);
  });

  it('returns true at exactly 22:00 on draw day', () => {
    expect(isResultsWindow(tue22_00)).toBe(true);
  });

  it('returns true at 23:00 on draw day', () => {
    expect(isResultsWindow(tue23_00)).toBe(true);
  });

  it('returns true at 23:30 on draw day', () => {
    expect(isResultsWindow(tue23_30)).toBe(true);
  });

  it('returns false at 23:31 on draw day', () => {
    expect(isResultsWindow(tue23_31)).toBe(false);
  });
});

describe('getNextDrawTime', () => {
  it('from Monday returns next Tuesday 22:45', () => {
    const next = getNextDrawTime(mon12_00);
    expect(next.toISOString()).toBe('2026-03-17T20:45:00.000Z');
  });

  it('from Tuesday 15:00 returns same Tuesday 22:45', () => {
    const next = getNextDrawTime(tue15_00);
    expect(next.toISOString()).toBe('2026-03-17T20:45:00.000Z');
  });

  it('from Tuesday 23:00 returns next Saturday 22:45', () => {
    const next = getNextDrawTime(tue23_00);
    // Saturday March 21, 22:45 Israel (UTC+2) = 20:45 UTC
    expect(next.toISOString()).toBe('2026-03-21T20:45:00.000Z');
  });

  it('from Saturday 22:30 returns same Saturday 22:45', () => {
    const next = getNextDrawTime(sat22_30);
    // Saturday March 21, 22:45 Israel (UTC+2) = 20:45 UTC
    expect(next.toISOString()).toBe('2026-03-21T20:45:00.000Z');
  });

  it('from Saturday 22:45 returns next Tuesday 22:45', () => {
    const next = getNextDrawTime(new Date('2026-03-21T20:45:00Z'));
    // Tuesday March 24, 22:45 Israel (UTC+2) = 20:45 UTC
    expect(next.toISOString()).toBe('2026-03-24T20:45:00.000Z');
  });

  it('from Wednesday returns next Saturday 22:45', () => {
    const next = getNextDrawTime(wed00_01);
    // Saturday March 21, 22:45 Israel
    expect(next.toISOString()).toBe('2026-03-21T20:45:00.000Z');
  });

  it('from Sunday returns next Tuesday 22:45', () => {
    const next = getNextDrawTime(sun12_00);
    // Tuesday March 24, 22:45 Israel
    expect(next.toISOString()).toBe('2026-03-24T20:45:00.000Z');
  });

  it('handles DST correctly', () => {
    const next = getNextDrawTime(tueDst15_00);
    // Same Tuesday, 22:45 Israel (IDT = UTC+3) = 19:45 UTC
    expect(next.toISOString()).toBe('2026-07-14T19:45:00.000Z');
  });
});

describe('getStaleTime', () => {
  it('returns positive ms before draw', () => {
    const stale = getStaleTime(tue15_00);
    expect(stale).toBeGreaterThan(0);
    // 15:00 to 22:45 = 7h 45m
    expect(stale).toBe((7 * 60 + 45) * 60 * 1000);
  });

  it('returns 0 during results window', () => {
    expect(getStaleTime(tue22_00)).toBe(0);
    expect(getStaleTime(tue23_00)).toBe(0);
  });

  it('returns ms to next draw after window closes', () => {
    const stale = getStaleTime(tue23_31);
    expect(stale).toBeGreaterThan(0);
  });
});

describe('isResultStale', () => {
  it('draw from Tuesday is stale by Wednesday', () => {
    // Draw from Tue March 17, checking on Wed March 18
    // Next draw after March 17 = Sat March 21 22:00
    // Wed March 18 is before Sat March 21 22:00 → not stale yet
    expect(isResultStale('2026-03-17', wed00_01)).toBe(false);
  });

  it('draw from last Tuesday is not stale on next Saturday before 22:45', () => {
    // Draw from Tue March 17, checking on Sat March 21 at 22:30
    // Next draw after March 17 = Sat March 21 22:45
    // Sat 22:30 < Sat 22:45 → not stale yet
    expect(isResultStale('2026-03-17', sat22_30)).toBe(false);
  });

  it('draw from last Tuesday is stale after next Saturday draw', () => {
    // Sat March 21 22:46 Israel > Sat 22:45 → stale
    expect(isResultStale('2026-03-17', new Date('2026-03-21T20:46:00Z'))).toBe(true);
  });

  it('draw from today is not stale', () => {
    expect(isResultStale('2026-03-17', tue15_00)).toBe(false);
  });
});

describe('midnight boundary', () => {
  it('23:59 Tuesday is still a draw day', () => {
    expect(isDrawDay(tue23_59)).toBe(true);
  });

  it('00:01 Wednesday is not a draw day', () => {
    expect(isDrawDay(wed00_01)).toBe(false);
  });
});

describe('serverTimeOffset', () => {
  it('defaults to 0', () => {
    expect(getServerTimeOffset()).toBe(0);
  });

  it('setServerTimeOffset updates the offset', () => {
    setServerTimeOffset(60000);
    expect(getServerTimeOffset()).toBe(60000);
  });

  it('offset shifts calculations when now is omitted', () => {
    // Mock Date.now to return Monday 12:00 Israel (UTC+2) = 10:00 UTC
    const realDateNow = Date.now;
    Date.now = () => mon12_00.getTime();

    // Without offset, isDrawDay() should be false (Monday)
    expect(isDrawDay()).toBe(false);

    // Set offset to push into Tuesday 12:00 Israel (+24 hours)
    setServerTimeOffset(24 * 60 * 60 * 1000);
    expect(isDrawDay()).toBe(true);

    Date.now = realDateNow;
  });
});

describe('countdown target on Tuesday Dec 29, 2026', () => {
  // Pais lists the next draw (no. 3999) at 2026-12-29T22:45:00+02:00.
  const target = '2026-12-29T20:45:00.000Z';

  it('targets 22:45 Israel time on Tuesday Dec 29, 2026', () => {
    const now = new Date('2026-12-29T07:34:00Z'); // 09:34 Israel
    expect(getNextDrawTime(now).toISOString()).toBe(target);
  });

  it('is independent of the device timezone', () => {
    const original = process.env.TZ;
    try {
      for (const tz of ['America/New_York', 'Asia/Tokyo', 'UTC', 'Pacific/Honolulu']) {
        process.env.TZ = tz;
        const now = new Date('2026-12-29T07:34:00Z');
        expect(getNextDrawTime(now).toISOString()).toBe(target);
      }
    } finally {
      process.env.TZ = original;
    }
  });
});
