import {
  isSumDistributionBuckets,
  sumBucketKeyFor,
  sumDistributionShares,
  sumOfNumbers,
  type SumBucketKey,
  type SumDistributionBucket,
} from '@/lib/analyticsCompute';

export interface SumRangeHintData {
  sum: number;
  bucketKey: SumBucketKey;
  /** Whole-number share of all-time draws in that bucket. */
  percent: number;
}

/**
 * Sum-range hint for the Build screen.
 * Shown only for a regular 6-number set once all 6 numbers are picked.
 * Systematic sets (8/10/12) are skipped: each of their combinations has its
 * own sum, so a single range would be misleading.
 */
export function computeSumRangeHint(
  selectedNumbers: readonly number[],
  setSize: number,
  allTimeBuckets: readonly SumDistributionBucket[] | undefined | null,
): SumRangeHintData | null {
  if (setSize !== 6 || selectedNumbers.length !== 6) return null;
  if (!isSumDistributionBuckets(allTimeBuckets)) return null;
  const total = allTimeBuckets.reduce((acc, b) => acc + b.count, 0);
  if (total === 0) return null;

  const sum = sumOfNumbers(selectedNumbers);
  const bucketKey = sumBucketKeyFor(sum);
  const share = sumDistributionShares(allTimeBuckets).find((b) => b.key === bucketKey);
  if (!share) return null;
  return { sum, bucketKey, percent: Math.round(share.percent) };
}
