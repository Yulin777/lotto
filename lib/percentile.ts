/**
 * The one percentile table (#87).
 *
 * Static hypergeometric distribution percentiles for Israeli Lotto: 6 from 37
 * plus 1 strong from 7. Values are the cumulative "better than X%" of random
 * combinations. Keys are `<matchCount>` or `<matchCount>s` for a strong match;
 * `6s` is the jackpot, which has no percentage.
 *
 * The reveal cards render from this table and `computeMatches` writes the same
 * numbers into `matches.percentile`, so the stored history and the live display
 * cannot drift apart.
 */
const PERCENTILE_VALUES: Record<string, number> = {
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
};

/** Key for a match result, e.g. 4 with the strong number is `4s`. */
export function percentileKey(matchCount: number, strongMatched: boolean): string {
  return `${matchCount}${strongMatched ? 's' : ''}`;
}

/** The jackpot has no percentile; every other result has a value. */
export function isJackpot(matchCount: number, strongMatched: boolean): boolean {
  return percentileKey(matchCount, strongMatched) === '6s';
}

/** Stored percentile for a result. The jackpot stores 100. */
export function percentileValue(matchCount: number, strongMatched: boolean): number {
  return PERCENTILE_VALUES[percentileKey(matchCount, strongMatched)] ?? 0;
}

/**
 * Every key and value, for tests and for the reveal text. Frozen: `Readonly` is
 * a compile-time promise only, and a caller that mutated the returned object
 * would move the table both the reveal and `computeMatches` read (#87).
 */
export function percentileTable(): Readonly<Record<string, number>> {
  return Object.freeze({ ...PERCENTILE_VALUES });
}
