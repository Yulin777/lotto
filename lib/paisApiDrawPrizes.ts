import { ok, err } from './result.ts';
import type { Result } from './result.ts';
import type { ParseError } from './paisTypes.ts';
import { missingTiers, sortRows, toInt } from './paisDrawPrizes.ts';
import type { DrawPrizeRow, DrawPrizes, PrizeTier } from './paisDrawPrizes.ts';

// The unofficial Pais API on Azure as a prize-table source (#166).
//
// It is frozen at draw 3744, so it fills history and nothing else; the Pais
// per-draw page covers everything after it. Both end in the same `DrawPrizes`
// shape, so storage and the UI never learn which source a draw came from.

/** The Azure API's tier keys. Its `sumPrize` is the prize per winner, not the tier total. */
const API_TIERS: Record<string, PrizeTier> = {
  sixPlus: '6+strong',
  six: '6',
  fivePlus: '5+strong',
  five: '5',
  fourPlus: '4+strong',
  four: '4',
  threePlus: '3+strong',
  three: '3',
};

/**
 * Map one draw from the unofficial Pais API to the same shape.
 *
 * The API's `sumPrize` is the prize per winner: cross-checked against the Pais page
 * for 224 tier rows across 14 draws from 3000 to 3744, winners, per-winner prizes
 * and draw totals all matched (#166 decision record). The API has no EXTRA table.
 */
export function mapPaisApiDraw(value: unknown): Result<DrawPrizes, ParseError> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return err({ reason: 'API draw is not an object' });
  }
  const draw = value as Record<string, unknown>;
  const drawNumber = toInt(draw._id);
  if (drawNumber === null) {
    return err({ reason: 'API draw has no draw number' });
  }

  const rows: DrawPrizeRow[] = [];
  const skipped: string[] = [];
  for (const [key, game] of [['winTableReg', 'lotto'], ['winTableDouble', 'double']] as const) {
    const table = draw[key];
    if (!table || typeof table !== 'object') continue;
    for (const [apiTier, tier] of Object.entries(API_TIERS)) {
      const cell = (table as Record<string, unknown>)[apiTier];
      if (!cell || typeof cell !== 'object') continue;
      const winners = toInt((cell as Record<string, unknown>).winners);
      const prizePerWinner = toInt((cell as Record<string, unknown>).sumPrize);
      if (winners === null || prizePerWinner === null) {
        skipped.push(`${game} ${tier}: unreadable cell`);
        continue;
      }
      rows.push({ game, tier, winners, prizePerWinner });
    }
  }

  if (!rows.some((r) => r.game === 'lotto')) {
    return err({ reason: `API draw ${drawNumber}: no lotto prize table` });
  }
  const incomplete = missingTiers(rows);
  if (incomplete.length > 0) {
    return err({
      reason: `API draw ${drawNumber}: incomplete prize table, missing ${incomplete.join(', ')}`,
      skippedErrors: skipped,
    });
  }
  if (skipped.length > 0) {
    console.warn(`[paisDrawPrizes] API draw ${drawNumber}: ${skipped.length} cells skipped:`, skipped);
  }

  return ok({
    drawNumber,
    rows: sortRows(rows),
    totalPrizes: toInt(draw.sumGivenPrizes),
  });
}
