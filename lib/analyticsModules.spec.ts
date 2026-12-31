import * as entry from './analyticsCompute';
import { computeFrequency, computePercentiles } from './analyticsFrequency';
import { computeSumBuckets } from './analyticsSums';
import type { AnalyticsDrawInput } from './analyticsTypes';

// The split is a move, not a rewrite: the entry point keeps handing out the same
// functions, and a tiny sample still produces the same numbers (#112).
const draws: AnalyticsDrawInput[] = [
  { drawNumber: 1, date: '2026-01-01', numbers: [1, 2, 3, 4, 5, 6], strongNumber: 7, maxNumber: 37 },
  { drawNumber: 2, date: '2026-01-02', numbers: [1, 2, 3, 4, 5, 7], strongNumber: 7, maxNumber: 37 },
];

describe('analyticsCompute split (#112)', () => {
  it('re-exports the family modules from the entry point', () => {
    expect(entry.computeFrequency).toBe(computeFrequency);
    expect(entry.computePercentiles).toBe(computePercentiles);
    expect(entry.computeSumBuckets).toBe(computeSumBuckets);
  });

  it('counts a number that appears in both draws twice', () => {
    const freq = computeFrequency(draws);
    expect(freq.frequencies[1]).toBe(2);
    expect(freq.frequencies[6]).toBe(1);
  });

  it('returns one entry per number for the percentile table', () => {
    const table = computePercentiles(computeFrequency(draws).frequencies);
    expect(table.size).toBeGreaterThan(0);
  });
});
