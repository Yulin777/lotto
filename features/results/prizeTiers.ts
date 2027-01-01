import { TIER_ORDER } from '@/lib/paisDrawPrizes';
import type { PrizeTier } from '@/lib/paisDrawPrizes';

/**
 * What one row of the Results prize table shows (#166).
 *
 * `lastDraw` is what a winning ticket actually got in the latest draw; `typical`
 * is the median per winner over recent draws. Both are null rather than zero when
 * there is nothing honest to show: a tier nobody won paid nothing, and a tier with
 * no history has no typical value yet.
 */
export interface PrizeTierView {
  tier: PrizeTier;
  /** Numbers matched: 6, 5, 4 or 3. */
  count: number;
  strong: boolean;
  lastDraw: number | null;
  winners: number | null;
  typical: number | null;
  /** How many recent draws the typical value stands on. */
  sampleSize: number;
}

/** A `draw_prizes` row, as the repository reads it. */
export interface PrizeRow {
  game: string;
  tier: string;
  winners: number;
  prize_per_winner: number;
}

/** A `lotto_prize_stats()` row. */
export interface PrizeStatRow {
  game: string;
  tier: string;
  draws_with_winners: number;
  median_prize: number;
}

/** Draws a tier needs before its median is shown as the typical payout. */
export const MIN_TYPICAL_SAMPLE = 3;

/** `'6+strong'` -> six numbers and the strong one. */
export function tierParts(tier: PrizeTier): { count: number; strong: boolean } {
  const strong = tier.endsWith('+strong');
  return { count: parseInt(strong ? tier.slice(0, 1) : tier, 10), strong };
}

/**
 * The lotto prize table, top tier first, joined with the medians.
 *
 * Only the lotto game is shown: the app's sets are lotto sets, and Double Lotto
 * and EXTRA are stored for later but are not what this table is about.
 */
export function buildPrizeTierViews(rows: PrizeRow[], stats: PrizeStatRow[]): PrizeTierView[] {
  const lotto = rows.filter((row) => row.game === 'lotto');
  const byTier = new Map(lotto.map((row) => [row.tier, row]));
  const statByTier = new Map(stats.filter((s) => s.game === 'lotto').map((s) => [s.tier, s]));

  return TIER_ORDER.lotto.map((tier) => {
    const row = byTier.get(tier);
    const stat = statByTier.get(tier);
    const { count, strong } = tierParts(tier);
    return {
      tier,
      count,
      strong,
      // Pais publishes 0 ₪ for a tier nobody won; that is not a payout to show.
      lastDraw: row && row.winners > 0 ? row.prize_per_winner : null,
      winners: row ? row.winners : null,
      // A median over one or two draws is not a "typical" payout, so the value is
      // withheld until there is a sample worth calling one.
      typical: stat && stat.draws_with_winners >= MIN_TYPICAL_SAMPLE ? stat.median_prize : null,
      sampleSize: stat ? stat.draws_with_winners : 0,
    };
  });
}
