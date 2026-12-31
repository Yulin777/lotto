import type { TimeRange, AnalyticsDrawInput, RangeAnalyticsStats } from './analyticsTypes.ts';
import { filterDrawsByRange } from './analyticsRanges.ts';
import { computeFrequency, computeOverdue, computeOddEven } from './analyticsFrequency.ts';
import { computeSumDistribution } from './analyticsSums.ts';
import { computeCommonPairs } from './analyticsPairs.ts';
import { computeNumberDetails } from './analyticsNumbers.ts';

// Re-exported so every existing import of lib/analyticsCompute keeps working (#112).
export * from './analyticsTypes.ts';
export * from './analyticsRanges.ts';
export * from './analyticsFrequency.ts';
export * from './analyticsSums.ts';
export * from './analyticsPairs.ts';
export * from './analyticsNumbers.ts';
export function computeAllRangeStats(
  allDraws: readonly AnalyticsDrawInput[],
  range: TimeRange,
  now: Date = new Date(),
): RangeAnalyticsStats {
  const filtered = filterDrawsByRange(allDraws, range, now);
  return {
    frequency: computeFrequency(filtered),
    overdue: computeOverdue(filtered),
    odd_even: computeOddEven(filtered),
    sum_distribution: computeSumDistribution(filtered),
    common_pairs: computeCommonPairs(filtered),
    number_details: computeNumberDetails(filtered),
  };
}
