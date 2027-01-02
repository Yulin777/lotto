// Types and shared constants for the analytics aggregates (#112).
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

// The pool constants live in gameConstants.ts (#67); re-exported here
// because the edge functions import them from this module.
export { LOTTO_MIN, LOTTO_MAX, NUMBERS } from './gameConstants.ts';

/**
 * Deadband (1.5 percentage points) between recent-half and earlier-half
 * appearance rates within the selected range so near-equal halves read "steady".
 */
export const TREND_RATE_DEADBAND = 0.015;
