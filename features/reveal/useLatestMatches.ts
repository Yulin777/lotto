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

/** Sets per request. PostgREST takes the ids in the URL, so the list is chunked. */
const SET_ID_CHUNK = 100;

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

      // matches_latest returns exactly one row per set (its latest draw), so
      // there is no window to size and no client-side dedup: a set that was
      // skipped for the latest draw still shows the match it does have (#91).
      // The chunks go out together: a 250-set account would otherwise wait for
      // three round-trips, and one failing chunk would throw away the two that
      // succeeded and re-fetch all three on retry (#91).
      const chunks: string[][] = [];
      for (let i = 0; i < setIds.length; i += SET_ID_CHUNK) {
        chunks.push(setIds.slice(i, i + SET_ID_CHUNK));
      }
      const responses = await Promise.all(
        chunks.map((chunk) =>
          supabase
            .from('matches_latest')
            .select('*')
            .in('set_id', chunk),
        ),
      );
      const rows: Record<string, unknown>[] = [];
      for (const { data, error } of responses) {
        if (error) throw error;
        rows.push(...(data ?? []));
      }
      return rows.map(mapMatch);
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
