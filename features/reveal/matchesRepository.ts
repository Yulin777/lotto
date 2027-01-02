import { supabase } from '@/lib/supabase';
import type { Match } from '@/lib/types';
import { mapMatch } from './matchMappers';

/** Sets per request. PostgREST takes the ids in the URL, so the list is chunked. */
const SET_ID_CHUNK = 100;

/**
 * The matches query, out of the hook (#57). `matches_latest` returns exactly one
 * row per set (its latest draw), so there is no window to size and no client-side
 * dedup: a set that was skipped for the latest draw still shows the match it does
 * have (#91).
 *
 * The chunks go out together: a 250-set account would otherwise wait for three
 * round-trips, and one failing chunk would throw away the two that succeeded and
 * re-fetch all three on retry (#91). Any failing chunk fails the whole read, which
 * is what the hook did before it was moved here.
 */
export async function fetchLatestMatches(setIds: string[]): Promise<Match[]> {
  if (setIds.length === 0) return [];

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

  const rows: Parameters<typeof mapMatch>[0][] = [];
  for (const { data, error } of responses) {
    if (error) throw error;
    rows.push(...(data ?? []));
  }
  return rows.map(mapMatch);
}

/**
 * Mark one match revealed. Returns the database error instead of throwing:
 * the reveal still closes on failure, and the caller reports the error with
 * its code so a stuck `revealed` flag is learned about (#320).
 */
export async function markMatchRevealed(
  matchId: string,
): Promise<{ error: { message: string; code?: string } | null }> {
  const { error } = await supabase
    .from('matches')
    .update({ revealed: true })
    .eq('id', matchId);
  return { error };
}
