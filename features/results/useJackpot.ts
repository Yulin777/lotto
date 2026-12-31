import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { setAnnouncedSalesClose } from '@/lib/drawSchedule';
import { fetchNextJackpot } from './jackpotRepository';

export type { NextJackpotRow } from './jackpotRepository';

/**
 * Upcoming draw's announced jackpot, read from the public next_draw table.
 * The table is filled every 30 minutes by the Pais relay through the
 * fetchDrawResults Edge Function (Pais blocks direct calls from browsers'
 * cross-origin requests and from Supabase's own network).
 */
export function useJackpot() {
  const query = useQuery({
    queryKey: ['jackpot', 'next_draw'],
    queryFn: () => fetchNextJackpot(),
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
