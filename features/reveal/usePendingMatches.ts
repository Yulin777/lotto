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
 * Batch-fetches all unrevealed matches for the given set IDs.
 * Returns a map of setId → most recent pending Match (or undefined).
 */
export function usePendingMatches(setIds: string[]) {
  const query = useQuery({
    queryKey: ['matches', 'pending', ...setIds],
    queryFn: async () => {
      if (setIds.length === 0) return [];

      const { data, error } = await supabase
        .from('matches')
        .select('*')
        .in('set_id', setIds)
        .eq('revealed', false)
        .order('draw_number', { ascending: false });

      if (error) throw error;
      return (data ?? []).map(mapMatch);
    },
    staleTime: getStaleTime(),
    enabled: setIds.length > 0,
  });

  const matchesBySet = new Map<string, Match>();
  for (const match of query.data ?? []) {
    // Keep only the most recent (first encountered, since ordered DESC)
    if (!matchesBySet.has(match.setId)) {
      matchesBySet.set(match.setId, match);
    }
  }

  return {
    matchesBySet,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}
