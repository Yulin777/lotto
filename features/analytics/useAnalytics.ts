import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { DrawResult } from '@/lib/types';
import type { TimeRange, FrequencyData, AnalyticsCacheRow } from './types';

// Client-side frequency computation from draws
export function computeFrequencyFromDraws(draws: DrawResult[], timeRange: TimeRange): FrequencyData {
  const now = new Date();
  let filteredDraws = draws;

  if (timeRange !== 'all_time') {
    const cutoff = new Date();
    if (timeRange === 'last_year') cutoff.setFullYear(now.getFullYear() - 1);
    else if (timeRange === 'last_6_months') cutoff.setMonth(now.getMonth() - 6);
    else if (timeRange === 'last_30_days') cutoff.setDate(now.getDate() - 30);
    filteredDraws = draws.filter((d) => new Date(d.date) >= cutoff);
  }

  const frequencies: Record<number, number> = {};
  for (let n = 1; n <= 37; n++) frequencies[n] = 0;
  for (const draw of filteredDraws) {
    for (const n of draw.numbers) {
      frequencies[n] = (frequencies[n] ?? 0) + 1;
    }
  }

  return { frequencies, totalDraws: filteredDraws.length };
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
        // Table may not exist yet or no data — return null for fallback
        if (error.code === 'PGRST116' || error.code === '42P01') return null;
        throw error;
      }
      return data;
    },
    staleTime: 1000 * 60 * 60, // 1 hour
    retry: false, // Don't retry if table doesn't exist
  });
}

export function useFrequencyData(draws: DrawResult[], timeRange: TimeRange) {
  // Use server cache if available, otherwise compute client-side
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
