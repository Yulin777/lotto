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

export const TIME_RANGE_LABELS: Record<TimeRange, string> = {
  all_time: 'All Time',
  last_year: 'Last Year',
  last_6_months: 'Last 6 Months',
  last_30_days: 'Last 30 Days',
  last_50_draws: 'Last 50 draws',
  last_100_draws: 'Last 100 draws',
  last_500_draws: 'Last 500 draws',
  last_1000_draws: 'Last 1000 draws',
};

/** Chip order: time ranges, then count ranges, with All time last, in one scrollable row. */
export const TIME_RANGES: TimeRange[] = [
  'last_year',
  'last_6_months',
  'last_30_days',
  'last_50_draws',
  'last_100_draws',
  'last_500_draws',
  'last_1000_draws',
  'all_time',
];

/** Pro-only time ranges (gated in Epic 9) */
export const PRO_TIME_RANGES: TimeRange[] = ['all_time', 'last_year', 'last_100_draws', 'last_500_draws', 'last_1000_draws'];
