import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { DrawResult } from '@/lib/types';
import {
  computeAllRangeStats,
  filterDrawsByRange,
  isSumDistributionBuckets,
} from '@/lib/analyticsCompute';
import { normalizeOverdueEntries, type OverdueEntry } from './useOverdueData';
import type {
  TimeRange,
  FrequencyData,
  OddEvenData,
  SumDistributionBucket,
  PairEntry,
  NumberDetailsMap,
  AnalyticsCacheRow,
} from './types';

export interface RangeAnalyticsData {
  frequency: FrequencyData;
  overdue: OverdueEntry[];
  oddEven: OddEvenData;
  sumDistribution: SumDistributionBucket[];
  commonPairs: PairEntry[];
  numberDetails: NumberDetailsMap;
  computedAt: string | null;
}

const isSumBuckets = isSumDistributionBuckets;

/**
 * Single source of truth for all Analytics widgets for the selected time range.
 * Reads all precomputed stat types from Supabase `analytics_cache` in one query.
 *
 * `allowLocalFallback` decides what happens when the cache has nothing for this range.
 * A Pro user keeps the identical pure computation on local draws, so their screen works
 * offline. A free user does not: the Pro ranges are computed server-side and served from
 * the gated cache (migration 025), and computing them here from the public `draws` table
 * would be the client-side gate this was meant to replace (#36). It is a gate on this
 * app's path, not on the data: `draws` is public, so anyone can compute a range by hand.
 */
export function useRangeAnalytics(
  draws: DrawResult[],
  timeRange: TimeRange,
  { allowLocalFallback = true }: { allowLocalFallback?: boolean } = {},
) {
  const query = useQuery<Record<string, AnalyticsCacheRow> | null>({
    queryKey: ['analytics-range', 2, timeRange],
    queryFn: async () => {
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
      for (const row of data as Array<{ stat_type: string; data: unknown; computed_at: string }>) {
        byType[row.stat_type] = row;
      }
      return byType;
    },
    staleTime: 1000 * 60 * 15, // 15 minutes
    retry: false,
  });

  const fallback = useMemo(() => {
    const filtered = filterDrawsByRange(draws, timeRange);
    const stats = computeAllRangeStats(draws, timeRange);
    return {
      filtered,
      stats,
      overdue: normalizeOverdueEntries(stats.overdue, filtered),
    };
  }, [draws, timeRange]);

  /**
   * What a free user sees for a Pro range: the shape, with nothing in it. Built from
   * constants, not from `fallback`: an "empty" result that still carried the locally
   * computed frequencies would be the same numbers by another name (#36 review).
   */
  const empty = useMemo<RangeAnalyticsData>(
    () => ({
      frequency: { frequencies: {}, totalDraws: 0 },
      overdue: [],
      oddEven: { oddPercent: 0, evenPercent: 0, totalDraws: 0 },
      sumDistribution: [],
      commonPairs: [],
      numberDetails: {},
      computedAt: null,
    }),
    [],
  );

  const data: RangeAnalyticsData = useMemo(() => {
    const cached = query.data;
    if (!cached && !allowLocalFallback) return empty;
    if (!cached) {
      return {
        frequency: fallback.stats.frequency,
        overdue: fallback.overdue,
        oddEven: fallback.stats.odd_even,
        sumDistribution: fallback.stats.sum_distribution,
        commonPairs: fallback.stats.common_pairs,
        numberDetails: fallback.stats.number_details,
        computedAt: null,
      };
    }

    const freqRaw = cached.frequency?.data;
    const frequency =
      freqRaw && typeof freqRaw === 'object'
        ? (freqRaw as FrequencyData)
        : allowLocalFallback ? fallback.stats.frequency : empty.frequency;

    const overdueRaw = cached.overdue?.data;
    const overdue = Array.isArray(overdueRaw)
      ? normalizeOverdueEntries(overdueRaw, fallback.filtered)
      : allowLocalFallback ? fallback.overdue : empty.overdue;

    const oddEvenRaw = cached.odd_even?.data;
    const oddEven =
      oddEvenRaw && typeof oddEvenRaw === 'object'
        ? (oddEvenRaw as OddEvenData)
        : allowLocalFallback ? fallback.stats.odd_even : empty.oddEven;

    const sumRaw = cached.sum_distribution?.data;
    const sumDistribution = isSumBuckets(sumRaw)
      ? sumRaw
      : allowLocalFallback ? fallback.stats.sum_distribution : empty.sumDistribution;

    const pairsRaw = cached.common_pairs?.data;
    const commonPairs = Array.isArray(pairsRaw)
      ? (pairsRaw as PairEntry[])
      : allowLocalFallback ? fallback.stats.common_pairs : empty.commonPairs;

    const detailsRaw = cached.number_details?.data;
    const numberDetails =
      detailsRaw && typeof detailsRaw === 'object'
        ? (detailsRaw as NumberDetailsMap)
        : allowLocalFallback ? fallback.stats.number_details : empty.numberDetails;

    return {
      frequency,
      overdue,
      oddEven,
      sumDistribution,
      commonPairs,
      numberDetails,
      computedAt: cached.frequency?.computed_at ?? null,
    };
  }, [query.data, fallback, allowLocalFallback, empty]);

  return {
    data,
    isLoading: query.isLoading && draws.length === 0,
    isError: query.isError,
    refetch: query.refetch,
  };
}
