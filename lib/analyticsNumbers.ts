import type { AnalyticsDrawInput, NumberDetailsMap } from './analyticsTypes.ts';
import { LOTTO_MIN, LOTTO_MAX, NUMBERS, TREND_RATE_DEADBAND } from './analyticsTypes.ts';

// Per-number detail rows (#112).

export function computeNumberDetails(
  draws: readonly AnalyticsDrawInput[],
  maxAppearances: number = 10,
): NumberDetailsMap {
  const mid = Math.floor(draws.length / 2);
  const recentLen = mid;
  const earlierLen = draws.length - mid;

  const details: NumberDetailsMap = {};
  const recentCounts: Record<number, number> = {};
  const earlierCounts: Record<number, number> = {};

  for (const n of NUMBERS) {
    details[n] = { frequency: 0, trend: 'flat', lastAppearances: [] };
    recentCounts[n] = 0;
    earlierCounts[n] = 0;
  }

  for (let i = 0; i < draws.length; i++) {
    const draw = draws[i];
    const isRecent = i < mid;
    const dateStr = draw.date.slice(0, 10);

    for (const num of draw.numbers) {
      if (num < LOTTO_MIN || num > LOTTO_MAX) continue;
      const entry = details[num];
      entry.frequency++;
      if (entry.lastAppearances.length < maxAppearances) {
        entry.lastAppearances.push({ drawNumber: draw.drawNumber, date: dateStr });
      }
      if (isRecent) {
        recentCounts[num]++;
      } else {
        earlierCounts[num]++;
      }
    }
  }

  if (recentLen > 0 && earlierLen > 0) {
    for (const n of NUMBERS) {
      const recentRate = recentCounts[n] / recentLen;
      const earlierRate = earlierCounts[n] / earlierLen;
      const diff = recentRate - earlierRate;
      if (diff > TREND_RATE_DEADBAND) {
        details[n].trend = 'up';
      } else if (diff < -TREND_RATE_DEADBAND) {
        details[n].trend = 'down';
      } else {
        details[n].trend = 'flat';
      }
    }
  }

  return details;
}
