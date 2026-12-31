import { supabase } from '@/lib/supabase';
import type { Match } from '@/lib/types';
import { mapMatch } from '@/features/reveal/matchMappers';

/**
 * Every revealed match, oldest draw first, for the Analytics history chart (#57).
 *
 * This hook used to carry its own copy of the `matches` row mapping; it now uses
 * the shared mapper, so a column change reaches all three readers at once.
 */
export async function fetchRevealedMatches(): Promise<Match[]> {
  const { data, error } = await supabase
    .from('matches')
    .select('*')
    .eq('revealed', true)
    .order('draw_number', { ascending: true });
  if (error) throw error;
  return (data ?? []).map(mapMatch);
}
