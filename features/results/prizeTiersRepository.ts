import { supabase } from '@/lib/supabase';
import type { PrizeRow, PrizeStatRow } from './prizeTiers';

/**
 * The prize queries, out of the hook (#57): the hook owns the cache key and
 * staleness, this module owns what is asked of the database.
 *
 * Errors are thrown; the react-query caller decides what a failure means.
 */

/** One draw's stored prize rows (#166). Empty until the relay has fetched that draw. */
export async function fetchDrawPrizes(drawNumber: number): Promise<PrizeRow[]> {
  const { data, error } = await supabase
    .from('draw_prizes')
    .select('game, tier, winners, prize_per_winner')
    .eq('draw_number', drawNumber);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    game: row.game ?? '',
    tier: row.tier ?? '',
    winners: row.winners ?? 0,
    prize_per_winner: row.prize_per_winner ?? 0,
  }));
}

/**
 * Median prize per tier over the last 52 draws that have prizes, excluding tiers
 * nobody won. Computed in the database (`lotto_prize_stats`, migration 028) so the
 * app does not pull a year of prize rows to answer one number.
 */
export async function fetchPrizeStats(): Promise<PrizeStatRow[]> {
  const { data, error } = await supabase.rpc('lotto_prize_stats');
  if (error) throw error;
  return (data ?? []).map((row) => ({
    game: row.game ?? '',
    tier: row.tier ?? '',
    draws_with_winners: row.draws_with_winners ?? 0,
    median_prize: row.median_prize ?? 0,
  }));
}
