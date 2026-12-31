import {
  getAnnouncedSalesClose,
  getNextDrawTime,
  subscribeAnnouncedSalesClose,
  getStaleTime,
  isResultsWindow,
  setAnnouncedSalesClose,
} from './drawSchedule';

// 2026-12-29 is a Tuesday, a draw day in Israel (UTC+2 in December).
const TUESDAY_2100 = new Date('2026-12-29T19:00:00.000Z'); // 21:00 Israel
const SATURDAY_2045 = '2027-01-02T20:45:00.000Z'; // next draw, Sat 2027-01-02 22:45 Israel

afterEach(() => {
  setAnnouncedSalesClose(null);
});

describe('announced sales close (#90)', () => {
  it('counts down to the announced close instead of 22:45', () => {
    const announced = new Date('2026-12-29T20:30:00.000Z'); // 22:30 Israel

    expect(getNextDrawTime(TUESDAY_2100, announced).toISOString()).toBe(announced.toISOString());
  });

  it('moves the results window with the announced close', () => {
    const announced = new Date('2026-12-29T20:30:00.000Z'); // 22:30 Israel

    // 45 minutes either side of 22:30: 21:45 to 23:15.
    expect(isResultsWindow(new Date('2026-12-29T19:50:00.000Z'), announced)).toBe(true); // 21:50
    expect(isResultsWindow(new Date('2026-12-29T21:10:00.000Z'), announced)).toBe(true); // 23:10
    expect(isResultsWindow(new Date('2026-12-29T21:20:00.000Z'), announced)).toBe(false); // 23:20
  });

  it('keeps the window anchored just past the close, but stops calling it the next draw', () => {
    const announced = new Date('2026-12-29T20:30:00.000Z'); // 22:30 Israel
    const after = new Date('2026-12-29T21:00:00.000Z'); // 23:00 Israel, 30 minutes past

    expect(isResultsWindow(after, announced)).toBe(true); // window runs to 23:15
    expect(getNextDrawTime(after, announced).toISOString()).toBe(SATURDAY_2045);
  });

  it('ignores an announcement from an earlier draw', () => {
    const stale = new Date('2026-12-26T20:45:00.000Z'); // Saturday's close, three days old

    // Falls back to 22:45 Israel and the 22:00-23:30 window.
    expect(getNextDrawTime(TUESDAY_2100, stale).toISOString()).toBe('2026-12-29T20:45:00.000Z');
    expect(isResultsWindow(new Date('2026-12-29T20:10:00.000Z'), stale)).toBe(true); // 22:10
    expect(isResultsWindow(new Date('2026-12-29T21:40:00.000Z'), stale)).toBe(false); // 23:40
  });

  it('keeps the 22:45 schedule when nothing is announced', () => {
    expect(getNextDrawTime(TUESDAY_2100, null).toISOString()).toBe('2026-12-29T20:45:00.000Z');
    expect(isResultsWindow(new Date('2026-12-29T20:10:00.000Z'), null)).toBe(true);
  });

  it('lets the module-level close move every staleTime at once', () => {
    const announced = new Date('2026-12-29T20:30:00.000Z'); // 22:30 Israel
    setAnnouncedSalesClose(announced);

    // 21:00 Israel: 90 minutes to the announced close, not 105 to 22:45.
    expect(getStaleTime(TUESDAY_2100)).toBe(90 * 60 * 1000);
  });

  it('treats a null announced close as no announcement', () => {
    setAnnouncedSalesClose(new Date('2026-12-29T20:30:00.000Z'));
    setAnnouncedSalesClose(null);

    expect(getStaleTime(TUESDAY_2100)).toBe(105 * 60 * 1000);
  });
});

describe('an announced close only moves its own draw (#90)', () => {
  // 2026-12-30 is a Wednesday, between Tuesday's and Saturday's draws.
  const WEDNESDAY_1200 = new Date('2026-12-30T10:00:00.000Z'); // 12:00 Israel
  const SATURDAY_2230 = new Date('2027-01-02T20:30:00.000Z'); // Sat 22:30 Israel

  it('follows the announced close for the upcoming draw on a non-draw day', () => {
    expect(getNextDrawTime(WEDNESDAY_1200, SATURDAY_2230).toISOString()).toBe(
      SATURDAY_2230.toISOString(),
    );
  });

  it('never skips tonight draw because the announcement points at the next one', () => {
    // Tuesday 21:00 with a stale `next_draw` row that already points at Saturday.
    const tonight = getNextDrawTime(TUESDAY_2100, SATURDAY_2230);
    expect(tonight.toISOString()).toBe('2026-12-29T20:45:00.000Z'); // 22:45 Israel
  });

  it('ignores an announcement that is not on a draw day', () => {
    const wednesday = new Date('2026-12-30T20:30:00.000Z'); // Wed 22:30 Israel
    expect(getNextDrawTime(WEDNESDAY_1200, wednesday).toISOString()).toBe(
      '2027-01-02T20:45:00.000Z',
    );
  });

  it('ignores an announcement more than a week out', () => {
    const far = new Date('2027-01-16T20:30:00.000Z'); // Sat, two weeks out
    expect(getNextDrawTime(WEDNESDAY_1200, far).toISOString()).toBe(
      '2027-01-02T20:45:00.000Z',
    );
  });

  it('keeps the post-midnight half of a late window', () => {
    // Sat 2027-01-02 closes at 23:50, so the window runs to 00:35 on Sunday.
    const lateClose = new Date('2027-01-02T21:50:00.000Z'); // 23:50 Israel
    const sundayNight = new Date('2027-01-02T22:20:00.000Z'); // 00:20 Israel, Sunday
    expect(isResultsWindow(sundayNight, lateClose)).toBe(true);
    expect(getNextDrawTime(sundayNight, lateClose).toISOString()).toBe(
      '2027-01-05T20:45:00.000Z',
    );
  });
});

describe('a second announcement reaches what already rendered (#90 review)', () => {
  it('notifies subscribers only when the close actually changes', () => {
    const seen: Array<Date | null> = [];
    const unsubscribe = subscribeAnnouncedSalesClose(() => seen.push(getAnnouncedSalesClose()));

    setAnnouncedSalesClose(new Date('2026-12-29T20:30:00.000Z'));
    setAnnouncedSalesClose(new Date('2026-12-29T20:30:00.000Z')); // same instant
    setAnnouncedSalesClose(null);

    unsubscribe();
    setAnnouncedSalesClose(new Date('2026-12-29T20:45:00.000Z')); // after unsubscribe

    expect(seen.map((d) => d?.toISOString() ?? null)).toEqual([
      '2026-12-29T20:30:00.000Z',
      null,
    ]);
  });
});
