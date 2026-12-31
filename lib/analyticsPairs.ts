import type { AnalyticsDrawInput, PairEntry } from './analyticsTypes.ts';

// Most common pairs (#112).

export function computeCommonPairs(
  draws: readonly AnalyticsDrawInput[],
  topN: number = 4,
): PairEntry[] {
  const pairMap = new Map<string, PairEntry>();

  for (const draw of draws) {
    const nums = draw.numbers;
    for (let i = 0; i < nums.length; i++) {
      for (let j = i + 1; j < nums.length; j++) {
        const a = Math.min(nums[i], nums[j]);
        const b = Math.max(nums[i], nums[j]);
        const key = `${a}-${b}`;
        const existing = pairMap.get(key);
        if (existing) {
          existing.count++;
        } else {
          pairMap.set(key, { a, b, count: 1 });
        }
      }
    }
  }

  return [...pairMap.values()]
    .sort((x, y) => y.count - x.count || x.a - y.a || x.b - y.b)
    .slice(0, topN);
}

/**
 * Compute per-number frequency, trend (recent half vs earlier half of range),
 * and up to 10 most recent appearances within the provided draws (sorted newest-first).
 */
