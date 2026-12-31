import type { TimeRange, AnalyticsDrawInput, RangeAnalyticsStats } from './analyticsTypes';
import { filterDrawsByRange } from './analyticsRanges';
import { computeFrequency, computeOverdue, computeOddEven } from './analyticsFrequency';
import { computeSumDistribution } from './analyticsSums';
import { computeCommonPairs } from './analyticsPairs';
import { computeNumberDetails } from './analyticsNumbers';

// Re-exported so every existing import of lib/analyticsCompute keeps working (#112).
export * from './analyticsTypes';
export * from './analyticsRanges';
export * from './analyticsFrequency';
export * from './analyticsSums';
export * from './analyticsPairs';
export * from './analyticsNumbers';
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
