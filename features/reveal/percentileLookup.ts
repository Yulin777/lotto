import { translate } from '@/lib/i18n';
import { isJackpot, percentileKey, percentileTable } from '@/lib/percentile';

/**
 * Reveal text for a match result. The table itself lives in `lib/percentile.ts`,
 * shared with `computeMatches`, which writes the same numbers into
 * `matches.percentile` (#87).
 */
export function getPercentileText(
  matchCount: number,
  strongMatched: boolean,
  totalCombinations?: number,
): string {
  // One key format, from the module that owns the table (#87).
  const key = percentileKey(matchCount, strongMatched);
  const value = percentileTable()[key];

  if (value === undefined) {
    return String(matchCount) + '/6';
  }

  if (isJackpot(matchCount, strongMatched)) {
    return totalCombinations
      ? translate('reveal.jackpotCombos', { total: totalCombinations })
      : translate('reveal.jackpot');
  }

  const pctStr = String(value) + '%';

  const matchLabel = strongMatched
    ? translate('reveal.plusStrong', { count: matchCount })
    : translate('reveal.matchCount', { count: matchCount });

  if (totalCombinations) {
    return translate('reveal.betterThanCombos', { match: matchLabel, total: totalCombinations, pct: pctStr });
  }

  return translate('reveal.betterThan', { match: matchLabel, pct: pctStr });
}
