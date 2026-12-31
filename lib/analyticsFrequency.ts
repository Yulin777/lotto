import type { AnalyticsDrawInput, FrequencyData, OverdueCacheEntry, OddEvenData } from './analyticsTypes.ts';
import { LOTTO_MIN, LOTTO_MAX, NUMBERS } from './analyticsTypes.ts';

// Frequency, percentile, overdue and odd/even aggregates (#112).

export function computeFrequency(draws: readonly AnalyticsDrawInput[]): FrequencyData {
  const frequencies: Record<number, number> = {};
  for (const n of NUMBERS) frequencies[n] = 0;

  for (const draw of draws) {
    for (const num of draw.numbers) {
      if (num >= LOTTO_MIN && num <= LOTTO_MAX) {
        frequencies[num] = (frequencies[num] ?? 0) + 1;
      }
    }
  }

  return { frequencies, totalDraws: draws.length };
}

/**
 * Rank percentiles (0..1) across numbers 1..37, shared by the heatmap and popup.
 */
export function computePercentiles(frequencies: Record<number, number>): Map<number, number> {
  const entries = NUMBERS.map((n) => ({ n, freq: frequencies[n] ?? 0 }));
  const sorted = [...entries].sort((a, b) => a.freq - b.freq || a.n - b.n);
  const percentiles = new Map<number, number>();
  for (let i = 0; i < sorted.length; i++) {
    percentiles.set(sorted[i].n, (i + 1) / sorted.length);
  }
  return percentiles;
}

/**
 * Compute overdue entries within the provided draws (sorted newest-first).
 * drawsSince is the number of draws in this range since the number last appeared.
 */
export function computeOverdue(draws: readonly AnalyticsDrawInput[]): OverdueCacheEntry[] {
  const lastSeen: Record<number, { index: number; date: string }> = {};

  for (let i = 0; i < draws.length; i++) {
    const draw = draws[i];
    for (const num of draw.numbers) {
      if (num >= LOTTO_MIN && num <= LOTTO_MAX && lastSeen[num] === undefined) {
        lastSeen[num] = { index: i, date: draw.date.slice(0, 10) };
      }
    }
  }

  const result: OverdueCacheEntry[] = [];
  for (const n of NUMBERS) {
    const seen = lastSeen[n];
    if (seen) {
      result.push({
        number: n,
        drawsSince: seen.index,
        lastDate: seen.date,
      });
    } else {
      result.push({
        number: n,
        drawsSince: draws.length,
        lastDate: null,
      });
    }
  }

  result.sort((a, b) => b.drawsSince - a.drawsSince || a.number - b.number);
  return result;
}

export function computeOddEven(draws: readonly AnalyticsDrawInput[]): OddEvenData {
  if (draws.length === 0) {
    return { oddPercent: 0, evenPercent: 0, totalDraws: 0 };
  }

  let totalOdd = 0;
  let totalNumbers = 0;
  for (const draw of draws) {
    for (const num of draw.numbers) {
      if (num % 2 !== 0) totalOdd++;
      totalNumbers++;
    }
  }

  if (totalNumbers === 0) {
    return { oddPercent: 0, evenPercent: 0, totalDraws: draws.length };
  }

  const oddPercent = (totalOdd / totalNumbers) * 100;
  const roundedOdd = Math.round(oddPercent * 100) / 100;
  return {
    oddPercent: roundedOdd,
    evenPercent: Math.round((100 - roundedOdd) * 100) / 100,
    totalDraws: draws.length,
  };
}

/** 20-wide sum buckets for the 6 main numbers (possible sums run 21..207). */
