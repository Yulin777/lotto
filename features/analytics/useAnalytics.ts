import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { DrawResult } from '@/lib/types';
import {
  computeAllRangeStats,
  computeFrequency,
  filterDrawsByRange,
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

// Client-side frequency computation from draws
export function computeFrequencyFromDraws(draws: DrawResult[], timeRange: TimeRange): FrequencyData {
  return computeFrequency(filterDrawsByRange(draws, timeRange));
}

export function useAnalytics(statType: string, timeRange: TimeRange) {
  return useQuery<AnalyticsCacheRow | null>({
    queryKey: ['analytics', statType, timeRange],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('analytics_cache')
        .select('data, computed_at')
        .eq('stat_type', statType)
        .eq('time_range', timeRange)
        .single();
      if (error) {
        if (error.code === 'PGRST116' || error.code === '42P01') return null;
        throw error;
      }
      return data;
    },
    staleTime: 1000 * 60 * 15, // 15 minutes
    retry: false,
  });
}

export function useFrequencyData(draws: DrawResult[], timeRange: TimeRange) {
  const { data: cached, isLoading: cacheLoading } = useAnalytics('frequency', timeRange);

  const clientData = useMemo(
    () => computeFrequencyFromDraws(draws, timeRange),
    [draws, timeRange],
  );

  if (cached?.data && typeof cached.data === 'object') {
    return {
      data: cached.data as FrequencyData,
      isLoading: false,
    };
  }

  return {
    data: clientData,
    isLoading: cacheLoading && draws.length === 0,
  };
}

export interface RangeAnalyticsData {
  frequency: FrequencyData;
  overdue: OverdueEntry[];
  oddEven: OddEvenData;
  sumDistribution: SumDistributionBucket[];
  commonPairs: PairEntry[];
  numberDetails: NumberDetailsMap;
  computedAt: string | null;
}

function isSumBuckets(val: unknown): val is SumDistributionBucket[] {
  return (
    Array.isArray(val) &&
    val.length === 3 &&
    typeof (val[0] as Record<string, unknown>)?.key === 'string'
  );
}

/**
 * Single source of truth for all Analytics widgets for the selected time range.
 * Reads all precomputed stat types from Supabase `analytics_cache` in one query,
 * falling back to the identical pure computation on local draws if cache is unavailable.
 */
export function useRangeAnalytics(draws: DrawResult[], timeRange: TimeRange) {
  const query = useQuery<Record<string, AnalyticsCacheRow> | null>({
    queryKey: ['analytics-range', timeRange],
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

  const data: RangeAnalyticsData = useMemo(() => {
    const cached = query.data;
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
        : fallback.stats.frequency;

    const overdueRaw = cached.overdue?.data;
    const overdue = Array.isArray(overdueRaw)
      ? normalizeOverdueEntries(overdueRaw, fallback.filtered)
      : fallback.overdue;

    const oddEvenRaw = cached.odd_even?.data;
    const oddEven =
      oddEvenRaw && typeof oddEvenRaw === 'object'
        ? (oddEvenRaw as OddEvenData)
        : fallback.stats.odd_even;

    const sumRaw = cached.sum_distribution?.data;
    const sumDistribution = isSumBuckets(sumRaw)
      ? sumRaw
      : fallback.stats.sum_distribution;

    const pairsRaw = cached.common_pairs?.data;
    const commonPairs = Array.isArray(pairsRaw)
      ? (pairsRaw as PairEntry[])
      : fallback.stats.common_pairs;

    const detailsRaw = cached.number_details?.data;
    const numberDetails =
      detailsRaw && typeof detailsRaw === 'object'
        ? (detailsRaw as NumberDetailsMap)
        : fallback.stats.number_details;

    return {
      frequency,
      overdue,
      oddEven,
      sumDistribution,
      commonPairs,
      numberDetails,
      computedAt: cached.frequency?.computed_at ?? null,
    };
  }, [query.data, fallback]);

  return {
    data,
    isLoading: query.isLoading && draws.length === 0,
  };
}
