import { formatCacheDate } from './analyticsCache';

describe('formatCacheDate', () => {
  it('formats the cache timestamp as a date and time in Israel time', () => {
    expect(formatCacheDate('2026-12-29T10:00:00.000Z')).toBe('29/12/2026 12:00');
  });

  it('rolls over to the Israel date when UTC is still on the previous day', () => {
    // 22:30 UTC is 00:30 the next day in Israel (UTC+2 in December).
    expect(formatCacheDate('2026-12-29T22:30:00.000Z')).toBe('30/12/2026 00:30');
  });

  it('returns null when there is no timestamp or it is unparseable', () => {
    expect(formatCacheDate(null)).toBeNull();
    expect(formatCacheDate(undefined)).toBeNull();
    expect(formatCacheDate('')).toBeNull();
    expect(formatCacheDate('not a date')).toBeNull();
  });
});
