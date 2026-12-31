import type { AnalyticsDrawInput, SumBucketKey, SumDistributionBucket } from './analyticsTypes.ts';

// Sum distribution buckets and shares (#112).

export const SUM_BUCKET_DEFS: readonly { key: SumBucketKey; min: number; max: number }[] = [
  { key: 'under_80', min: 21, max: 79 },
  { key: '80_99', min: 80, max: 99 },
  { key: '100_119', min: 100, max: 119 },
  { key: '120_139', min: 120, max: 139 },
  { key: '140_159', min: 140, max: 159 },
  { key: '160_plus', min: 160, max: 300 },
] as const;

export function sumOfNumbers(numbers: readonly number[]): number {
  return numbers.reduce((a, b) => a + b, 0);
}

/** Bucket a 6-number sum falls into. */
export function sumBucketKeyFor(sum: number): SumBucketKey {
  for (const def of SUM_BUCKET_DEFS) {
    if (sum >= def.min && sum <= def.max) return def.key;
  }
  return sum < SUM_BUCKET_DEFS[0].min ? SUM_BUCKET_DEFS[0].key : '160_plus';
}

export interface SumBucketShare extends SumDistributionBucket {
  /** Share of draws in this bucket, 0..100, rounded to 1 decimal. */
  percent: number;
}

/**
 * Adds 1-decimal percentage shares and sorts by share descending
 * (ties keep the natural bucket order).
 */
export function sumDistributionShares(
  buckets: readonly SumDistributionBucket[],
): SumBucketShare[] {
  const total = buckets.reduce((acc, b) => acc + b.count, 0);
  const order = new Map(SUM_BUCKET_DEFS.map((d, i) => [d.key, i]));
  return buckets
    .map((b) => ({
      ...b,
      percent: total > 0 ? Math.round((b.count / total) * 1000) / 10 : 0,
    }))
    .sort(
      (a, b) =>
        b.count - a.count || (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0),
    );
}

/** True when cached data uses the current 6-bucket shape (old caches had 3). */
export function isSumDistributionBuckets(val: unknown): val is SumDistributionBucket[] {
  if (!Array.isArray(val) || val.length !== SUM_BUCKET_DEFS.length) return false;
  const keys = new Set<string>(SUM_BUCKET_DEFS.map((d) => d.key));
  return val.every(
    (b) =>
      b &&
      typeof b === 'object' &&
      keys.has((b as SumDistributionBucket).key) &&
      typeof (b as SumDistributionBucket).count === 'number',
  );
}

export function computeSumDistribution(
  draws: readonly AnalyticsDrawInput[],
): SumDistributionBucket[] {
  const buckets: SumDistributionBucket[] = SUM_BUCKET_DEFS.map((def) => ({
    ...def,
    count: 0,
  }));

  for (const draw of draws) {
    const sum = draw.numbers.reduce((a, b) => a + b, 0);
    for (const bucket of buckets) {
      if (sum >= bucket.min && sum <= bucket.max) {
        bucket.count++;
        break;
      }
    }
  }

  return buckets;
}
