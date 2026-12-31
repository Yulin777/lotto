import type { Database } from '@/lib/database.types';
import type { Match } from '@/lib/types';

type MatchRow = Database['public']['Tables']['matches']['Row'];

/** The `matches` columns the app reads. */
export type MatchFields = Pick<
  MatchRow,
  | 'id'
  | 'set_id'
  | 'draw_number'
  | 'matched_numbers'
  | 'strong_matched'
  | 'best_match_count'
  | 'best_combination'
  | 'percentile'
  | 'revealed'
  | 'created_at'
>;

/**
 * Narrow a `matches` row to the shape the reveal UI uses (#57). `matches_latest`
 * is a view over the same columns, so it narrows through the same type.
 */
export function mapMatch(row: MatchFields): Match {
  return {
    id: row.id ?? '',
    setId: row.set_id ?? '',
    drawNumber: row.draw_number ?? 0,
    matchedNumbers: Array.isArray(row.matched_numbers) ? row.matched_numbers : [],
    strongMatched: row.strong_matched ?? false,
    bestMatchCount: row.best_match_count ?? 0,
    bestCombination: Array.isArray(row.best_combination) ? row.best_combination : null,
    percentile: row.percentile ?? 0,
    revealed: row.revealed ?? false,
    createdAt: row.created_at ?? '',
  };
}
