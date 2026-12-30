export type TimeRange =
  | 'all_time'
  | 'last_year'
  | 'last_6_months'
  | 'last_30_days'
  | 'last_50_draws'
  | 'last_100_draws'
  | 'last_500_draws'
  | 'last_1000_draws';

export const TIME_RANGES: readonly TimeRange[] = [
  'all_time',
  'last_year',
  'last_6_months',
  'last_30_days',
  'last_50_draws',
  'last_100_draws',
  'last_500_draws',
  'last_1000_draws',
] as const;

/** Count-based ranges: the N most recent current-game draws. */
export const COUNT_RANGE_SIZES: Partial<Record<TimeRange, number>> = {
  last_50_draws: 50,
  last_100_draws: 100,
  last_500_draws: 500,
  last_1000_draws: 1000,
};

export type StatType =
  | 'frequency'
  | 'overdue'
  | 'odd_even'
  | 'sum_distribution'
  | 'common_pairs'
  | 'number_details';

export const STAT_TYPES: readonly StatType[] = [
  'frequency',
  'overdue',
  'odd_even',
  'sum_distribution',
  'common_pairs',
  'number_details',
] as const;

export interface AnalyticsDrawInput {
  drawNumber: number;
  date: string; // YYYY-MM-DD
  numbers: number[];
}

export interface FrequencyData {
  /** Map of number (1-37) to appearance count */
  frequencies: Record<number, number>;
  totalDraws: number;
}

export interface OverdueCacheEntry {
  number: number;
  drawsSince: number;
  lastDate: string | null;
}

export interface OddEvenData {
  oddPercent: number;
  evenPercent: number;
  totalDraws: number;
}

export type SumBucketKey =
  | 'under_80'
  | '80_99'
  | '100_119'
  | '120_139'
  | '140_159'
  | '160_plus';

export interface SumDistributionBucket {
  key: SumBucketKey;
  min: number;
  max: number;
  count: number;
}

export interface PairEntry {
  a: number;
  b: number;
  count: number;
}

export type TrendDirection = 'up' | 'down' | 'flat';

export interface NumberAppearance {
  drawNumber: number;
  date: string;
}

export interface NumberDetail {
  frequency: number;
  trend: TrendDirection;
  lastAppearances: NumberAppearance[];
}

export type NumberDetailsMap = Record<number, NumberDetail>;

export interface RangeAnalyticsStats {
  frequency: FrequencyData;
  overdue: OverdueCacheEntry[];
  odd_even: OddEvenData;
  sum_distribution: SumDistributionBucket[];
  common_pairs: PairEntry[];
  number_details: NumberDetailsMap;
}

export const LOTTO_MIN = 1;
export const LOTTO_MAX = 37;
const NUMBERS: readonly number[] = Array.from(
  { length: LOTTO_MAX - LOTTO_MIN + 1 },
  (_, i) => i + LOTTO_MIN,
);

/**
 * Deadband (1.5 percentage points) between recent-half and earlier-half
 * appearance rates within the selected range so near-equal halves read "steady".
 */
export const TREND_RATE_DEADBAND = 0.015;

export function getCutoffDateIso(range: TimeRange, now: Date = new Date()): string | null {
  if (range === 'all_time') return null;
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();
  let cutoff: Date;
  switch (range) {
    case 'last_year':
      cutoff = new Date(Date.UTC(y - 1, m, d));
      break;
    case 'last_6_months':
      cutoff = new Date(Date.UTC(y, m - 6, d));
      break;
    case 'last_30_days':
      cutoff = new Date(Date.UTC(y, m, d - 30));
      break;
    default:
      // all_time and count-based ranges have no date cutoff.
      return null;
  }
  return cutoff.toISOString().slice(0, 10);
}

/**
 * Filter draws by time range, or take the N newest draws for count ranges.
 * Preserves input order (expected newest-first).
 */
export function filterDrawsByRange<T extends { date: string }>(
  draws: readonly T[],
  range: TimeRange,
  now: Date = new Date(),
): T[] {
  const count = COUNT_RANGE_SIZES[range];
  if (count) return draws.slice(0, count);
  const cutoffStr = getCutoffDateIso(range, now);
  if (!cutoffStr) return [...draws];
  return draws.filter((d) => d.date.slice(0, 10) >= cutoffStr);
}

export function computeFrequency(draws: readonly AnalyticsDrawInput[]): FrequencyData {
  const frequencies: Record<number, number> = {};
  for (const n of NUMBERS) frequencies[n] = 0;

  for (const draw of draws) {
    for (const num of draw.numbers) {
      if (num >= LOTTO_MIN && num <= LOTTO_MAX) {
        frequencies[num] = (frequencies[num] ?? 0) + 1;
      }
    }
  }

  return { frequencies, totalDraws: draws.length };
}

/**
 * Rank percentiles (0..1) across numbers 1..37, shared by the heatmap and popup.
 */
export function computePercentiles(frequencies: Record<number, number>): Map<number, number> {
  const entries = NUMBERS.map((n) => ({ n, freq: frequencies[n] ?? 0 }));
  const sorted = [...entries].sort((a, b) => a.freq - b.freq || a.n - b.n);
  const percentiles = new Map<number, number>();
  for (let i = 0; i < sorted.length; i++) {
    percentiles.set(sorted[i].n, (i + 1) / sorted.length);
  }
  return percentiles;
}

/**
 * Compute overdue entries within the provided draws (sorted newest-first).
 * drawsSince is the number of draws in this range since the number last appeared.
 */
export function computeOverdue(draws: readonly AnalyticsDrawInput[]): OverdueCacheEntry[] {
  const lastSeen: Record<number, { index: number; date: string }> = {};

  for (let i = 0; i < draws.length; i++) {
    const draw = draws[i];
    for (const num of draw.numbers) {
      if (num >= LOTTO_MIN && num <= LOTTO_MAX && lastSeen[num] === undefined) {
        lastSeen[num] = { index: i, date: draw.date.slice(0, 10) };
      }
    }
  }

  const result: OverdueCacheEntry[] = [];
  for (const n of NUMBERS) {
    const seen = lastSeen[n];
    if (seen) {
      result.push({
        number: n,
        drawsSince: seen.index,
        lastDate: seen.date,
      });
    } else {
      result.push({
        number: n,
        drawsSince: draws.length,
        lastDate: null,
      });
    }
  }

  result.sort((a, b) => b.drawsSince - a.drawsSince || a.number - b.number);
  return result;
}

export function computeOddEven(draws: readonly AnalyticsDrawInput[]): OddEvenData {
  if (draws.length === 0) {
    return { oddPercent: 0, evenPercent: 0, totalDraws: 0 };
  }

  let totalOdd = 0;
  let totalNumbers = 0;
  for (const draw of draws) {
    for (const num of draw.numbers) {
      if (num % 2 !== 0) totalOdd++;
      totalNumbers++;
    }
  }

  if (totalNumbers === 0) {
    return { oddPercent: 0, evenPercent: 0, totalDraws: draws.length };
  }

  const oddPercent = (totalOdd / totalNumbers) * 100;
  const roundedOdd = Math.round(oddPercent * 100) / 100;
  return {
    oddPercent: roundedOdd,
    evenPercent: Math.round((100 - roundedOdd) * 100) / 100,
    totalDraws: draws.length,
  };
}

/** 20-wide sum buckets for the 6 main numbers (possible sums run 21..207). */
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

export function computeCommonPairs(
  draws: readonly AnalyticsDrawInput[],
  topN: number = 4,
): PairEntry[] {
  const pairMap = new Map<string, PairEntry>();

  for (const draw of draws) {
    const nums = draw.numbers;
    for (let i = 0; i < nums.length; i++) {
      for (let j = i + 1; j < nums.length; j++) {
        const a = Math.min(nums[i], nums[j]);
        const b = Math.max(nums[i], nums[j]);
        const key = `${a}-${b}`;
        const existing = pairMap.get(key);
        if (existing) {
          existing.count++;
        } else {
          pairMap.set(key, { a, b, count: 1 });
        }
      }
    }
  }

  return [...pairMap.values()]
    .sort((x, y) => y.count - x.count || x.a - y.a || x.b - y.b)
    .slice(0, topN);
}

/**
 * Compute per-number frequency, trend (recent half vs earlier half of range),
 * and up to 10 most recent appearances within the provided draws (sorted newest-first).
 */
export function computeNumberDetails(
  draws: readonly AnalyticsDrawInput[],
  maxAppearances: number = 10,
): NumberDetailsMap {
  const mid = Math.floor(draws.length / 2);
  const recentLen = mid;
  const earlierLen = draws.length - mid;

  const details: NumberDetailsMap = {};
  const recentCounts: Record<number, number> = {};
  const earlierCounts: Record<number, number> = {};

  for (const n of NUMBERS) {
    details[n] = { frequency: 0, trend: 'flat', lastAppearances: [] };
    recentCounts[n] = 0;
    earlierCounts[n] = 0;
  }

  for (let i = 0; i < draws.length; i++) {
    const draw = draws[i];
    const isRecent = i < mid;
    const dateStr = draw.date.slice(0, 10);

    for (const num of draw.numbers) {
      if (num < LOTTO_MIN || num > LOTTO_MAX) continue;
      const entry = details[num];
      entry.frequency++;
      if (entry.lastAppearances.length < maxAppearances) {
        entry.lastAppearances.push({ drawNumber: draw.drawNumber, date: dateStr });
      }
      if (isRecent) {
        recentCounts[num]++;
      } else {
        earlierCounts[num]++;
      }
    }
  }

  if (recentLen > 0 && earlierLen > 0) {
    for (const n of NUMBERS) {
      const recentRate = recentCounts[n] / recentLen;
      const earlierRate = earlierCounts[n] / earlierLen;
      const diff = recentRate - earlierRate;
      if (diff > TREND_RATE_DEADBAND) {
        details[n].trend = 'up';
      } else if (diff < -TREND_RATE_DEADBAND) {
        details[n].trend = 'down';
      } else {
        details[n].trend = 'flat';
      }
    }
  }

  return details;
}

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
