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
    refetch: query.refetch,
  };
}
