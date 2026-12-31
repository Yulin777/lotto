import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { setAnnouncedSalesClose } from '@/lib/drawSchedule';

export interface NextJackpotRow {
  jackpot: number | null;
  doubleJackpot: number | null;
  drawNumber: number | null;
  salesClose: string | null;
  /**
   * Exact announced close instant as the ISO string the database returned (#90).
   * Persisted query data goes through JSON, so a `Date` here would come back as a
   * string after a restart while its type still claimed otherwise.
   */
  announcedCloseIso: string | null;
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
        .select('draw_number, jackpot, double_jackpot, sales_close, sales_close_at')
        .eq('id', 1)
        .maybeSingle();
      if (error) throw error;
      const announcedCloseIso = (data?.sales_close_at as string | null) ?? null;
      return {
        jackpot: data?.jackpot != null ? Number(data.jackpot) : null,
        doubleJackpot: data?.double_jackpot != null ? Number(data.double_jackpot) : null,
        drawNumber: data?.draw_number != null ? Number(data.draw_number) : null,
        salesClose: (data?.sales_close as string | null) ?? null,
        announcedCloseIso,
      };
    },
    staleTime: 5 * 60 * 1000,
    // Show the cached value instantly, but always check the server on mount
    // and when the app/tab regains focus (same as the draws list).
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });

  // Publish from an effect rather than from the fetch, so it also happens when
  // the data came out of the persisted cache on a cold start: a restored
  // `next_draw` used to leave the schedule on the hardcoded 22:45 until a
  // refetch came back (#90 review).
  const announcedCloseIso = query.data?.announcedCloseIso;
  useEffect(() => {
    if (announcedCloseIso === undefined) return;
    const parsed = announcedCloseIso ? new Date(announcedCloseIso) : null;
    setAnnouncedSalesClose(parsed && !Number.isNaN(parsed.getTime()) ? parsed : null);
  }, [announcedCloseIso]);

  const announcedClose = useMemo(() => {
    const iso = query.data?.announcedCloseIso;
    if (!iso) return null;
    const parsed = new Date(iso);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }, [query.data?.announcedCloseIso]);

  return {
    jackpot: query.data?.jackpot ?? null,
    doubleJackpot: query.data?.doubleJackpot ?? null,
    drawNumber: query.data?.drawNumber ?? null,
    displayDate: query.data?.salesClose ?? null,
    announcedClose,
    isLoading: query.isLoading,
    // True when the jackpot fetch failed and no cached jackpot is available (#41).
    isError: query.isError && query.data === undefined,
    refetch: query.refetch,
  };
}
