/**
 * Static hypergeometric distribution percentiles for Lotto matches.
 * Based on Israel Lotto: 6 from 37 + 1 strong from 7.
 * Values are cumulative "better than X%" of random combinations.
 */

const PERCENTILES: Record<string, number | string> = {
  '0':  0,
  '1':  43,
  '2':  82,
  '3':  97,
  '4':  99.8,
  '5':  99.99,
  '6':  99.9999,
  '0s': 14,
  '1s': 50,
  '2s': 86,
  '3s': 98,
  '4s': 99.9,
  '5s': 99.999,
  '6s': 'Jackpot!',
};

export function getPercentileText(
  matchCount: number,
  strongMatched: boolean,
  totalCombinations?: number,
): string {
  const key = `${matchCount}${strongMatched ? 's' : ''}`;
  const value = PERCENTILES[key];

  if (value === undefined) {
    return `${matchCount}/6`;
  }

  if (value === 'Jackpot!') {
    return totalCombinations
      ? `6/6 + Strong - Best of ${totalCombinations} combinations - Jackpot!`
      : '6/6 + Strong - Jackpot!';
  }

  const pctStr = `${value}%`;

  const matchLabel = `${matchCount}/6${strongMatched ? ' + Strong' : ''}`;

  if (totalCombinations) {
    return `${matchLabel} - Best of ${totalCombinations} combinations - Better than ${pctStr}`;
  }

  return `${matchLabel} - Better than ${pctStr}`;
}
