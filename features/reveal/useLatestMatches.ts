import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { getStaleTime } from '@/lib/drawSchedule';
import type { Match } from '@/lib/types';

function mapMatch(row: Record<string, unknown>): Match {
  return {
    id: (row.id as string) ?? '',
    setId: (row.set_id as string) ?? '',
    drawNumber: (row.draw_number as number) ?? 0,
    matchedNumbers: Array.isArray(row.matched_numbers) ? row.matched_numbers : [],
    strongMatched: (row.strong_matched as boolean) ?? false,
    bestMatchCount: (row.best_match_count as number) ?? 0,
    bestCombination: Array.isArray(row.best_combination) ? row.best_combination : null,
    percentile: (row.percentile as number) ?? 0,
    revealed: (row.revealed as boolean) ?? false,
    createdAt: (row.created_at as string) ?? '',
  };
}

/**
 * Batch-fetches the most recent match for each set (revealed or not).
 * Returns a map of setId → most recent Match.
 */
export function useLatestMatches(setIds: string[]) {
  const sortedKey = useMemo(() => [...setIds].sort(), [setIds]);

  const query = useQuery({
    queryKey: ['matches', 'latest', sortedKey],
    queryFn: async () => {
      if (setIds.length === 0) return [];

      // Fetch at most 1 match per set. We over-fetch slightly (limit = N * 2)
      // to account for multiple matches per set, then dedup client-side.
      const { data, error } = await supabase
        .from('matches')
        .select('*')
        .in('set_id', setIds)
        .order('draw_number', { ascending: false })
        .limit(setIds.length * 2);

      if (error) throw error;
      return (data ?? []).map(mapMatch);
    },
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
