import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { getAnnouncedSalesClose, getDrawsStaleTime } from '@/lib/drawSchedule';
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
    staleTime: (query) => getDrawsStaleTime(query.state.data?.[0]?.date, undefined, getAnnouncedSalesClose()),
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
    // True when the fetch failed and no cached draws are available (#41).
    isError: query.isError && draws.length === 0,
    refetch: query.refetch,
  };
}
