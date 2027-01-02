import { supabase } from '@/lib/supabase';
import type { DrawResult } from '@/lib/types';
import { mapDraw } from './drawMappers';
import { LOTTO_MAX } from '@/lib/analyticsTypes';

/** PostgREST returns at most 1,000 rows per request, so the full history is read in pages. */
const PAGE_SIZE = 1000;

/** The Results list shows the latest draws only. */
export const RECENT_DRAWS_LIMIT = 50;

/**
 * The draws queries, out of the hooks (#57). Hooks own cache keys and staleness;
 * this module owns what is asked of the database, so a second caller (a repository
 * test, a future screen) asks the same question the same way.
 *
 * Errors are thrown: the react-query caller decides what a failure means, which is
 * how the hooks already behaved.
 */

/** The latest draws, newest first: what the Results screen lists. */
export async function fetchRecentDraws(limit: number = RECENT_DRAWS_LIMIT): Promise<DrawResult[]> {
  const { data, error } = await supabase
    .from('draws')
    .select('*')
    // Only 6-of-37 draws (1464 onward); older archive draws use other matrices.
    .eq('max_number', LOTTO_MAX)
    .order('draw_number', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []).map(mapDraw);
}

/**
 * Every 6-of-37 draw, newest first, paged past the PostgREST row cap.
 *
 * `useDraws` stops at the latest 50 draws, which is right for the Results list but
 * made Expert Pick's frequency, overdue, pair and Avoid Past Winners filters see
 * only about 6 months (#65). Expert Pick picks the strong number at random, so no
 * strong-number history (draws >= 2254) is involved.
 */
export async function fetchAllDraws(): Promise<DrawResult[]> {
  const all: DrawResult[] = [];
  const seen = new Set<number>();

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('draws')
      .select('draw_number, date, time, numbers, strong_number, total_prizes')
      .eq('max_number', LOTTO_MAX)
      .order('draw_number', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;

    const rows = data ?? [];
    for (const row of rows) {
      const draw = mapDraw(row);
      // A draw inserted while paging can shift offsets; keep each draw once.
      if (seen.has(draw.drawNumber)) continue;
      seen.add(draw.drawNumber);
      all.push(draw);
    }
    if (rows.length < PAGE_SIZE) break;
  }

  return all;
}
