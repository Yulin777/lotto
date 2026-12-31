import { useQuery } from '@tanstack/react-query';
import { getDrawsStaleTime } from '@/lib/drawSchedule';
import { fetchAllDraws } from './drawsRepository';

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
  return {
    draws: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}
