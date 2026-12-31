import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { getDrawsStaleTime } from '@/lib/drawSchedule';
import type { DrawResult } from '@/lib/types';

// PostgREST returns at most 1,000 rows per request, so the full history is read in pages.
const PAGE_SIZE = 1000;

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
 * Full draw history for Expert Pick (#65). `useDraws` stops at the latest 50
 * draws, which is right for the Results list but made Expert Pick's frequency,
 * overdue, pair and Avoid Past Winners filters see only about 6 months.
 * Regular-number history uses all max_number = 37 draws, same as analytics.
 * Expert Pick picks the strong number at random, so no strong-number history
 * (draws >= 2254) is involved.
 */
export function useFullDrawHistory() {
  const query = useQuery({
    queryKey: ['draws', 'full-history'],
    // Every 6-of-37 draw (draw 1464 onward), newest first.
    queryFn: async () => {
      const all: DrawResult[] = [];
      const seen = new Set<number>();
      for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await supabase
          .from('draws')
          .select('draw_number, date, time, numbers, strong_number, total_prizes')
      // Only 6-of-37 draws (1464 onward); older archive draws use other matrices.
      .eq('max_number', 37)
      .order('draw_number', { ascending: false })
          .range(from, from + PAGE_SIZE - 1);
        if (error) throw error;
        const rows = (data ?? []) as Record<string, unknown>[];
        for (const row of rows) {
          const draw = mapDraw(row);
          // A draw inserted while paging can shift offsets; keep each draw once.
          if (seen.has(draw.drawNumber)) continue;
          seen.add(draw.drawNumber);
          all.push(draw);
        }
        if (rows.length < PAGE_SIZE) break;
      }
      return all;
    },
    staleTime: (query) => getDrawsStaleTime(query.state.data?.[0]?.date),
  });
  return {
    draws: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}
