import type {
  TimeRange,
  StatType,
  FrequencyData,
  OverdueCacheEntry,
  OddEvenData,
  SumBucketKey,
  SumDistributionBucket,
  PairEntry,
  TrendDirection,
  NumberAppearance,
  NumberDetail,
  NumberDetailsMap,
  RangeAnalyticsStats,
} from '@/lib/analyticsCompute';

export type {
  TimeRange,
  StatType,
  FrequencyData,
  OverdueCacheEntry,
  OddEvenData,
  SumBucketKey,
  SumDistributionBucket,
  PairEntry,
  TrendDirection,
  NumberAppearance,
  NumberDetail,
  NumberDetailsMap,
  RangeAnalyticsStats,
};

export interface AnalyticsCacheRow {
  stat_type?: string;
  data: unknown;
  computed_at: string;
}

/** Chip order: time ranges, then count ranges, with All time last, in one scrollable row. */
export const TIME_RANGES: TimeRange[] = [
  'last_30_days',
  'last_6_months',
  'last_year',
  'last_50_draws',
  'last_100_draws',
  'last_500_draws',
  'last_1000_draws',
  'all_time',
];

/** Pro-only time ranges (gated in Epic 9) */
export const PRO_TIME_RANGES: TimeRange[] = ['all_time', 'last_year', 'last_100_draws', 'last_500_draws', 'last_1000_draws'];
