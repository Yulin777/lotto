export type TimeRange = 'all_time' | 'last_year' | 'last_6_months' | 'last_30_days';

export type StatType = 'frequency' | 'overdue' | 'odd_even' | 'sum_distribution';

export interface FrequencyData {
  /** Map of number (1-37) to appearance count */
  frequencies: Record<number, number>;
  totalDraws: number;
}

export interface AnalyticsCacheRow {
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
