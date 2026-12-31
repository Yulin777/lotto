import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface NextJackpotRow {
  jackpot: number | null;
  doubleJackpot: number | null;
  drawNumber: number | null;
  salesClose: string | null;
}

/**
 * Upcoming draw's announced jackpot, read from the public next_draw table.
 * The table is filled every 30 minutes by the Pais relay through the
 * fetchDrawResults Edge Function (Pais blocks direct calls from browsers'
 * cross-origin requests and from Supabase's own network).
 */
export function useJackpot() {
  const query = useQuery({
    queryKey: ['jackpot', 'next_draw'],
    queryFn: async (): Promise<NextJackpotRow> => {
      const { data, error } = await supabase
        .from('next_draw')
        .select('draw_number, jackpot, double_jackpot, sales_close')
        .eq('id', 1)
        .maybeSingle();
      if (error) throw error;
      return {
        jackpot: data?.jackpot != null ? Number(data.jackpot) : null,
        doubleJackpot: data?.double_jackpot != null ? Number(data.double_jackpot) : null,
        drawNumber: data?.draw_number != null ? Number(data.draw_number) : null,
        salesClose: (data?.sales_close as string | null) ?? null,
      };
    },
    staleTime: 5 * 60 * 1000,
    // Show the cached value instantly, but always check the server on mount
    // and when the app/tab regains focus (same as the draws list).
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });

  return {
    jackpot: query.data?.jackpot ?? null,
    doubleJackpot: query.data?.doubleJackpot ?? null,
    drawNumber: query.data?.drawNumber ?? null,
    displayDate: query.data?.salesClose ?? null,
    isLoading: query.isLoading,
    // True when the jackpot fetch failed and no cached jackpot is available (#41).
    isError: query.isError && query.data === undefined,
    refetch: query.refetch,
  };
}
