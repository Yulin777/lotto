import { useQuery } from '@tanstack/react-query';
import { getDrawsStaleTime } from '@/lib/drawSchedule';
import { fetchAllDraws } from './drawsRepository';
import { bundledDraws } from '@/lib/offlineDraws';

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
    queryFn: () => fetchAllDraws(),
    staleTime: (query) => getDrawsStaleTime(query.state.data?.[0]?.date),
  });
  // With no network and no cache there is still a history to filter: the bundled
  // snapshot, which keeps Expert Pick working on a first offline launch instead of
  // blocking the screen (#159).
  //
  // An empty successful result counts as no live data too. Without that, a database that
  // answered with zero rows left the screen blocked with nothing on it explaining why,
  // because the offline banner is gated on the error case.
  const live = query.data && query.data.length > 0 ? query.data : null;
  const isFallback = live === null;
  return {
    draws: live ?? bundledDraws(),
    isLoading: query.isLoading,
    isError: query.isError,
    isFallback,
    refetch: query.refetch,
  };
}
