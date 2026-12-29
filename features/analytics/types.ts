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
};

export const TIME_RANGES: TimeRange[] = ['all_time', 'last_year', 'last_6_months', 'last_30_days'];

/** Pro-only time ranges (gated in Epic 9) */
export const PRO_TIME_RANGES: TimeRange[] = ['all_time', 'last_year'];
