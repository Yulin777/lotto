import { isJackpot, percentileKey, percentileTable, percentileValue } from './percentile';

describe('percentile table (#87)', () => {
  it('pins every value the reveal cards and the stored column share', () => {
    expect(percentileTable()).toEqual({
      '0': 0,
      '1': 43,
      '2': 82,
      '3': 97,
      '4': 99.8,
      '5': 99.99,
      '6': 99.9999,
      '0s': 14,
      '1s': 50,
      '2s': 86,
      '3s': 98,
      '4s': 99.9,
      '5s': 99.999,
      '6s': 100,
    });
  });

  it('keys a result by match count and strong match', () => {
    expect(percentileKey(4, false)).toBe('4');
    expect(percentileKey(4, true)).toBe('4s');
  });

  it('marks 6 with the strong number as the jackpot', () => {
    expect(isJackpot(6, true)).toBe(true);
    expect(isJackpot(6, false)).toBe(false);
    expect(percentileValue(6, true)).toBe(100);
  });

  it('stores the same number the reveal text renders', () => {
    expect(percentileValue(3, true)).toBe(98);
    expect(percentileValue(0, false)).toBe(0);
  });

  it('falls back to 0 for an unknown key', () => {
    expect(percentileValue(9, false)).toBe(0);
  });
});

describe('the shared table cannot be moved at runtime (#87)', () => {
  it('returns a frozen copy, so a caller cannot change what computeMatches reads', () => {
    const table = percentileTable();

    expect(Object.isFrozen(table)).toBe(true);
    // A write is a no-op on a frozen object rather than an error in sloppy mode.
    (table as Record<string, number>)['6s'] = 1;
    expect(table['6s']).toBe(100);
    expect(percentileValue(6, true)).toBe(100);
  });
});
