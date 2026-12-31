import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { getDrawsStaleTime } from '@/lib/drawSchedule';
import type { DrawResult } from '@/lib/types';

function mapDraw(row: Record<string, unknown>): DrawResult {
  return {
    drawNumber: (row.draw_number as number) ?? 0,
    date: (row.date as string) ?? '',
    time: (row.time as string) ?? '',
    numbers: Array.isArray(row.numbers) ? row.numbers : [],
    strongNumber: (row.strong_number as number) ?? 0,
    totalPrizes: (row.total_prizes as number) ?? 0,
  };
}

/**
 * The latest `limit` draws, for callers that need more than the results screen's
 * window (Expert Pick weighs a filter against as much history as it can get) (#65).
 * A separate query key, so it does not evict or extend the screen's cached 50.
 */
export function useDrawHistory(limit: number) {
  const query = useQuery({
    queryKey: ['draws', 'history', limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('draws')
        .select('*')
        .eq('max_number', 37)
        .order('draw_number', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return (data ?? []).map(mapDraw);
    },
    staleTime: (query) => getDrawsStaleTime(query.state.data?.[0]?.date),
    refetchOnMount: 'always',
  });

  const draws = query.data ?? [];

  return {
    draws,
    latestDraw: draws.length > 0 ? draws[0] : null,
    pastDraws: draws.slice(1),
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export function useDraws() {
  const query = useQuery({
    queryKey: ['draws', 'history'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('draws')
        .select('*')
        // Only 6-of-37 draws (1464 onward); older archive draws use other matrices.
        .eq('max_number', 37)
        .order('draw_number', { ascending: false })
        .limit(50);

      if (error) throw error;
      return (data ?? []).map(mapDraw);
    },
    staleTime: (query) => getDrawsStaleTime(query.state.data?.[0]?.date),
    // Stale-while-revalidate: show the cached list instantly, but always check
    // the server on mount and when the app/tab regains focus.
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });

  const draws = query.data ?? [];

  return {
    latestDraw: draws.length > 0 ? draws[0] : null,
    pastDraws: draws.slice(1),
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}
