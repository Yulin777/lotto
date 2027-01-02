import { supabase } from '@/lib/supabase';
import type { AnalyticsCacheRow, TimeRange } from './types';

/**
 * The analytics-cache query, out of the hook (#57): the hook owns the cache
 * key, staleness and what a miss means for free vs Pro ranges; this module
 * owns what is asked of the database.
 *
 * Returns the rows keyed by stat_type, or null when the cache has nothing for
 * the range — including when the table does not exist yet (42P01), which the
 * hook treats as a miss, not a failure. Any other error is thrown.
 */
export async function fetchAnalyticsCache(
  timeRange: TimeRange,
): Promise<Record<string, AnalyticsCacheRow> | null> {
  const { data, error } = await supabase
    .from('analytics_cache')
    .select('stat_type, data, computed_at')
    .eq('time_range', timeRange);
  if (error) {
    if (error.code === '42P01') return null;
    throw error;
  }
  if (!data || data.length === 0) return null;
  const byType: Record<string, AnalyticsCacheRow> = {};
  for (const row of data as { stat_type: string; data: unknown; computed_at: string }[]) {
    byType[row.stat_type] = row;
  }
  return byType;
}
