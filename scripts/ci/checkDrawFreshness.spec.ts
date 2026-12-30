// eslint loaded separately
const { evaluateFreshness, mostRecentScheduledDraw } = require('./checkDrawFreshness.cjs');

describe('draw freshness check', () => {
  it('finds the most recent scheduled Tue/Sat draw in Israel time', () => {
    expect(mostRecentScheduledDraw(new Date('2026-12-30T07:00:00Z'))).toBe('2026-12-29'); // Wed
    expect(mostRecentScheduledDraw(new Date('2026-12-29T20:44:00Z'))).toBe('2026-12-26'); // Tue 22:44
    expect(mostRecentScheduledDraw(new Date('2026-12-29T20:45:00Z'))).toBe('2026-12-29'); // Tue 22:45
    expect(mostRecentScheduledDraw(new Date('2026-10-25T07:00:00Z'))).toBe('2026-10-24'); // after DST end
  });

  it('passes when the latest stored draw is the most recent scheduled draw', () => {
    expect(evaluateFreshness('2026-12-29', new Date('2026-12-30T07:00:00Z')).fail).toBe(false);
  });

  it('does not fail within 6h after the draw closed', () => {
    // Tue 29 Dec closed 20:45Z; 5h later.
    expect(evaluateFreshness('2026-12-26', new Date('2026-12-30T01:45:00Z')).fail).toBe(false);
  });

  it('fails when the latest stored draw is older and more than 6h passed', () => {
    expect(evaluateFreshness('2026-12-26', new Date('2026-12-30T07:00:00Z')).fail).toBe(true);
    expect(evaluateFreshness(null, new Date('2026-12-30T07:00:00Z')).fail).toBe(true);
  });
});
