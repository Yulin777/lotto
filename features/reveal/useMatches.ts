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

export function useMatches(setId: string) {
  const query = useQuery({
    queryKey: ['matches', setId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('matches')
        .select('*')
        .eq('set_id', setId)
        .eq('revealed', false)
        .order('draw_number', { ascending: false })
        .limit(1);

      if (error) throw error;
      return (data ?? []).map(mapMatch);
    },
    staleTime: getStaleTime(),
    enabled: !!setId,
  });

  const matches = query.data ?? [];

  return {
    pendingMatch: matches.length > 0 ? matches[0] : null,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}
