import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getStaleTime } from '@/lib/drawSchedule';
import type { Match } from '@/lib/types';
import { fetchLatestMatches } from './matchesRepository';

/**
 * Batch-fetches the most recent match for each set (revealed or not).
 * Returns a map of setId → most recent Match.
 */
export function useLatestMatches(setIds: string[]) {
  const sortedKey = useMemo(() => [...setIds].sort(), [setIds]);

  const query = useQuery({
    queryKey: ['matches', 'latest', sortedKey],
    queryFn: () => fetchLatestMatches(setIds),
    staleTime: getStaleTime(),
    enabled: setIds.length > 0,
  });

  const matchesBySet = useMemo(() => {
    const map = new Map<string, Match>();
    for (const match of query.data ?? []) {
      if (!map.has(match.setId)) {
        map.set(match.setId, match);
      }
    }
    return map;
  }, [query.data]);

  return {
    matchesBySet,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}
