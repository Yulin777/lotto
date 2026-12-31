import { getDrawsStaleTime, getStaleTime, isResultsWindow } from './drawSchedule';

// Israel is UTC+2 in winter. Draws: Tuesday and Saturday at 22:45 Israel time.
// Saturday Dec 19, 2026 draw -> next draw Tue Dec 22 22:45 IST = 20:45Z.
const sun20 = new Date('2026-12-20T10:00:00Z');
const tue22_after = new Date('2026-12-22T21:00:00Z'); // 23:00 Israel, after results window
const mon28 = new Date('2026-12-28T10:00:00Z');

describe('getDrawsStaleTime', () => {
  it('is 0 when there is no cached draw', () => {
    expect(getDrawsStaleTime(undefined, sun20)).toBe(0);
  });

  it('keeps a current cache fresh until the next draw', () => {
    expect(getDrawsStaleTime('2026-12-19', sun20)).toBe(getStaleTime(sun20));
    expect(getDrawsStaleTime('2026-12-19', sun20)).toBeGreaterThan(0);
  });

  it('is 0 once the draw following the latest cached draw has passed', () => {
    // Cache ending at Dec 19 is stale after the Dec 22 draw, even though the
    // old logic kept it fresh until the next upcoming draw.
    expect(getStaleTime(mon28)).toBeGreaterThan(0);
    expect(getDrawsStaleTime('2026-12-19', tue22_after)).toBe(0);
    expect(getDrawsStaleTime('2026-12-19', mon28)).toBe(0);
  });

  it('never exceeds the time until the draw following the cached draw', () => {
    const before = new Date('2026-12-22T18:00:00Z'); // 20:00 Israel, before sales close
    expect(getDrawsStaleTime('2026-12-19', before)).toBe(
      new Date('2026-12-22T20:45:00Z').getTime() - before.getTime(),
    );
  });
});

describe('the draws list follows the announced close (#90 review)', () => {
  // Saturday Dec 19 2026, 23:00 Israel: the draw has just closed and next_draw
  // already announces Tuesday's close, three days out.
  const sat2300 = new Date('2026-12-19T21:00:00Z');
  const tuesdayClose = new Date('2026-12-22T20:45:00Z');

  it('keeps the results window of the draw that just closed', () => {
    expect(isResultsWindow(sat2300, tuesdayClose)).toBe(true);
  });

  it('goes stale at the announced close, not the hardcoded one', () => {
    const monday = new Date('2026-12-21T10:00:00Z');
    const announced = getDrawsStaleTime('2026-12-19', monday, tuesdayClose);
    expect(announced).toBe(tuesdayClose.getTime() - monday.getTime());
    // An announcement that moves the close earlier shortens the cache with it.
    const earlier = new Date('2026-12-22T19:45:00Z');
    expect(getDrawsStaleTime('2026-12-19', monday, earlier)).toBe(earlier.getTime() - monday.getTime());
  });
});
