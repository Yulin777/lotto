import { useQuery } from '@tanstack/react-query';
import { getAnnouncedSalesClose, getDrawsStaleTime } from '@/lib/drawSchedule';
import { fetchRecentDraws } from './drawsRepository';

/**
 * How often to try again while the last refresh failed (#159).
 *
 * react-query's reconnect refetch needs an online manager, which this app does not wire
 * to a network module yet, and focus events only fire when the user comes back to the
 * screen. Polling at this interval while the query is in error is what clears the
 * offline banner on its own once the connection returns, and it stops on the first
 * success.
 */
export const STALE_POLL_MS = 30_000;

export function useDraws() {
  const query = useQuery({
    queryKey: ['draws', 'history'],
    queryFn: () => fetchRecentDraws(),
    staleTime: (query) => getDrawsStaleTime(query.state.data?.[0]?.date, undefined, getAnnouncedSalesClose()),
    // Stale-while-revalidate: show the cached list instantly, but always check
    // the server on mount and when the app/tab regains focus.
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    refetchInterval: (query) => (query.state.status === 'error' ? STALE_POLL_MS : false),
  });

  const draws = query.data ?? [];

  return {
    latestDraw: draws.length > 0 ? draws[0] : null,
    pastDraws: draws.slice(1),
    isLoading: query.isLoading,
    // True when the fetch failed and no cached draws are available (#41).
    isError: query.isError && draws.length === 0,
    // Showing cached draws after a failed refresh: the screen still works, but the user
    // is looking at older results and should be told (#159). The retry is react-query's
    // own refetch on reconnect and on focus, so nothing else has to schedule it.
    isStale: query.isError && draws.length > 0,
    refetch: query.refetch,
  };
}
