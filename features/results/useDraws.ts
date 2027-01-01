import { useQuery } from '@tanstack/react-query';
import { getAnnouncedSalesClose, getDrawsStaleTime } from '@/lib/drawSchedule';
import { fetchRecentDraws } from './drawsRepository';

export function useDraws() {
  const query = useQuery({
    queryKey: ['draws', 'history'],
    queryFn: () => fetchRecentDraws(),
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
    // Showing cached draws after a failed refresh: the screen still works, but the user
    // is looking at older results and should be told (#159). The retry is react-query's
    // own refetch on reconnect, which fires because onlineManager is wired to NetInfo
    // (#254), and on focus, so nothing else has to schedule it.
    isStale: query.isError && draws.length > 0,
    refetch: query.refetch,
  };
}
