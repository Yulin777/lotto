import { Result, ok, err } from '../../lib/result';
import type { DrawResult } from '../../lib/types';
import type { FilterConfig, FilteredSet, FilterError } from './types';
import { getActiveFilterCount } from './types';

type ValidSetSize = 6 | 8 | 10 | 12;

export const PRIMES = new Set([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37]);

const MAX_NUMBER = 37;
const MAX_STRONG = 7;
const MAX_RETRY = 100;

// --- Helpers ---

export function computeFrequencies(draws: DrawResult[]): Map<number, number> {
  const freq = new Map<number, number>();
  for (let n = 1; n <= MAX_NUMBER; n++) freq.set(n, 0);
  for (const draw of draws) {
    for (const n of draw.numbers) {
      freq.set(n, (freq.get(n) ?? 0) + 1);
    }
  }
  return freq;
}

export function computeOverdue(draws: DrawResult[]): Map<number, number> {
  // draws[0] is most recent. Returns draws since last appearance for each number.
  const overdue = new Map<number, number>();
  for (let n = 1; n <= MAX_NUMBER; n++) overdue.set(n, draws.length); // default: never seen

  for (let i = 0; i < draws.length; i++) {
    for (const n of draws[i].numbers) {
      if (overdue.get(n) === draws.length) {
        overdue.set(n, i); // i = draws since last appearance
      }
    }
  }
  return overdue;
}

export function computeCoOccurrence(draws: DrawResult[]): number[][] {
  // 38x38 matrix (1-indexed, index 0 unused)
  const matrix: number[][] = Array.from({ length: 38 }, () => new Array(38).fill(0));
  for (const draw of draws) {
    const nums = draw.numbers;
    for (let i = 0; i < nums.length; i++) {
      for (let j = i + 1; j < nums.length; j++) {
        matrix[nums[i]][nums[j]]++;
        matrix[nums[j]][nums[i]]++;
      }
    }
  }
  return matrix;
}

export function weightedSelect(
  weights: number[],
  count: number,
  random: () => number,
  coOccurrence: number[][] | null,
  coOccurrenceDrawCount = REFERENCE_WINDOW,
): number[] {
  // weights is 0-indexed array of length MAX_NUMBER (weights[0] = number 1, etc.)
  const selected: number[] = [];
  const w = weights.slice();

  for (let round = 0; round < count; round++) {
    let totalWeight = 0;
    for (let i = 0; i < MAX_NUMBER; i++) {
      if (w[i] > 0) totalWeight += w[i];
    }

    if (totalWeight <= 0) break;

    let r = random() * totalWeight;
    let pick = -1;
    for (let i = 0; i < MAX_NUMBER; i++) {
      if (w[i] <= 0) continue;
      r -= w[i];
      if (r <= 0) {
        pick = i;
        break;
      }
    }

    // Fallback for floating-point edge cases
    if (pick === -1) {
      for (let i = MAX_NUMBER - 1; i >= 0; i--) {
        if (w[i] > 0) {
          pick = i;
          break;
        }
      }
    }

    if (pick === -1) break;

    const num = pick + 1; // convert to 1-indexed
    selected.push(num);
    w[pick] = 0; // remove from pool

    // Apply pair synergy boost after each selection
    if (coOccurrence) {
      for (let i = 0; i < MAX_NUMBER; i++) {
        if (w[i] <= 0) continue;
        const coCount = coOccurrence[num][i + 1];
        if (coCount > 0) {
          // Scale the raw co-occurrence count to what it would be in 50 draws.
          const scaled = coCount * Math.min(1, REFERENCE_WINDOW / coOccurrenceDrawCount);
          w[i] *= 1 + scaled * 0.3;
        }
      }
    }
  }

  return selected;
}

// The weight formulas below were tuned when Expert Pick saw only the latest 50
// draws. With the full history (~2,500 draws) raw counts grow with the window,
// so pair and overdue weights are scaled back to a 50-draw window (#65).
const REFERENCE_WINDOW = 50;

function hasDrawDependentFilter(config: FilterConfig): boolean {
  return !!(
    config.frequencyBias?.enabled ||
    config.overduePriority?.enabled ||
    config.pairSynergy ||
    config.avoidPastWinners
  );
}

function checkConsecutive(numbers: number[], maxConsec: number): boolean {
  const sorted = numbers.slice().sort((a, b) => a - b);
  let streak = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) {
      streak++;
      if (streak > maxConsec) return false;
    } else {
      streak = 1;
    }
  }
  return true;
}

function pastWinnerKeys(draws: DrawResult[]): Set<string> {
  return new Set(draws.map((draw) => draw.numbers.slice().sort((a, b) => a - b).join(',')));
}

function checkAvoidPastWinners(numbers: number[], winners: Set<string>): boolean {
  return !winners.has(numbers.slice().sort((a, b) => a - b).join(','));
}

function getRatioTarget(
  ratio: '3:3' | '4:2',
  setSize: ValidSetSize,
): number {
  if (ratio === '3:3') {
    return Math.round(setSize / 2);
  }
  // '4:2' scaled proportionally
  return Math.round((setSize * 2) / 3);
}

function checkOddEven(numbers: number[], config: FilterConfig, setSize: ValidSetSize): boolean {
  if (config.oddEvenRatio === null || config.oddEvenRatio === 'auto') return true;
  const oddCount = numbers.filter((n) => n % 2 === 1).length;
  const target = getRatioTarget(config.oddEvenRatio, setSize);
  return oddCount === target;
}

function checkHighLow(numbers: number[], config: FilterConfig, setSize: ValidSetSize): boolean {
  if (config.highLowBalance === null || config.highLowBalance === 'auto') return true;
  const lowCount = numbers.filter((n) => n <= 18).length;
  const target = getRatioTarget(config.highLowBalance, setSize);
  return lowCount === target;
}

function checkSumRange(numbers: number[], config: FilterConfig): boolean {
  if (!config.sumRange?.enabled) return true;
  const sum = numbers.reduce((a, b) => a + b, 0);
  return sum >= config.sumRange.min && sum <= config.sumRange.max;
}

// --- Main ---

export function generateFilteredSet(
  config: FilterConfig,
  setSize: ValidSetSize,
  draws: DrawResult[],
  random: () => number = Math.random,
): Result<FilteredSet, FilterError> {
  // 1. Check draw-dependent filters with no draws
  if (hasDrawDependentFilter(config) && draws.length === 0) {
    return err({
      code: 'NO_DRAWS' as const,
      message: 'Historical draw data required for active filters',
    });
  }

  // 2. No filters -> pure random (like Quick Pick)
  if (getActiveFilterCount(config) === 0) {
    const pool = Array.from({ length: MAX_NUMBER }, (_, i) => i + 1);
    // Fisher-Yates shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const numbers = pool.slice(0, setSize).sort((a, b) => a - b);
    const strongNumber = Math.floor(random() * MAX_STRONG) + 1;
    return ok({ numbers, strongNumber, appliedFilters: 0 });
  }

  // 3. Build weight array (0-indexed, length 37: index i = number i+1)
  const baseWeights = new Array(MAX_NUMBER).fill(1.0);

  // 4. Apply weight-based filters

  // Frequency Bias
  if (config.frequencyBias?.enabled && draws.length > 0) {
    const freq = computeFrequencies(draws);
    let total = 0;
    for (const [, count] of freq) total += count;
    const avgCount = total / MAX_NUMBER;

    for (let i = 0; i < MAX_NUMBER; i++) {
      const n = i + 1;
      const count = freq.get(n) ?? 0;
      if (avgCount === 0) continue;
      const factor = count / avgCount;
      if (config.frequencyBias.value > 0) {
        // Hot: boost frequent numbers
        baseWeights[i] *= 1 + (factor - 1) * config.frequencyBias.value;
      } else if (config.frequencyBias.value < 0) {
        // Cold: boost rare numbers (invert factor)
        const invFactor = factor > 0 ? 1 / factor : 10;
        baseWeights[i] *= 1 + (invFactor - 1) * Math.abs(config.frequencyBias.value);
      }
      if (baseWeights[i] < 0.01) baseWeights[i] = 0.01;
    }
  }

  // Overdue Priority
  if (config.overduePriority?.enabled && draws.length > 0) {
    const overdue = computeOverdue(draws);
    for (let i = 0; i < MAX_NUMBER; i++) {
      const n = i + 1;
      const drawsSince = overdue.get(n) ?? draws.length;
      // Relative to a 50-draw window, capped at 1 (a number unseen for 50+
      // draws gets the full boost), so a longer history does not shrink it.
      const overdueFactor = Math.min(drawsSince / REFERENCE_WINDOW, 1);
      baseWeights[i] *= 1 + overdueFactor * config.overduePriority.intensity * 3;
    }
  }

  // Prime Bias
  if (config.primeBias) {
    for (let i = 0; i < MAX_NUMBER; i++) {
      if (PRIMES.has(i + 1)) {
        baseWeights[i] *= 2.0;
      }
    }
  }

  // Blacklist: zero out banned numbers
  const blacklistSet = new Set(
    (config.blacklist ?? []).filter((n) => n >= 1 && n <= MAX_NUMBER),
  );
  for (const n of blacklistSet) {
    baseWeights[n - 1] = 0;
  }

  // Whitelist: deduplicated numbers forced into the set
  const whitelist = Array.from(
    new Set((config.whitelist ?? []).filter((n) => n >= 1 && n <= MAX_NUMBER)),
  );
  const remainingSlots = setSize - whitelist.length;

  if (remainingSlots < 0) {
    return err({
      code: 'GENERATION_FAILED' as const,
      message: `Whitelist has ${whitelist.length} numbers but set size is ${setSize}`,
    });
  }

  // Remove whitelisted numbers from the random pool
  for (const n of whitelist) {
    baseWeights[n - 1] = 0;
  }

  const availablePoolCount = baseWeights.filter((w) => w > 0).length;
  if (availablePoolCount < remainingSlots) {
    return err({
      code: 'GENERATION_FAILED' as const,
      message: 'Too many numbers blacklisted for the selected set size',
    });
  }

  // Co-occurrence matrix (computed once, used during selection)
  const coOccurrence = config.pairSynergy ? computeCoOccurrence(draws) : null;
  const winnerKeys = config.avoidPastWinners ? pastWinnerKeys(draws) : new Set<string>();

  // 5 & 6. Weighted selection with hard-constraint retry loop
  let lastNumbers: number[] = [];

  for (let attempt = 0; attempt < MAX_RETRY; attempt++) {
    const randomPicks = weightedSelect(baseWeights, remainingSlots, random, coOccurrence, draws.length);
    const numbers = [...whitelist, ...randomPicks];

    if (numbers.length < setSize) continue;

    if (
      checkOddEven(numbers, config, setSize) &&
      checkHighLow(numbers, config, setSize) &&
      checkSumRange(numbers, config) &&
      (config.maxConsecutive === null || config.maxConsecutive === undefined || checkConsecutive(numbers, config.maxConsecutive)) &&
      (!config.avoidPastWinners || checkAvoidPastWinners(numbers, winnerKeys))
    ) {
      // 7. Sort ascending
      numbers.sort((a, b) => a - b);
      // 8. Strong number
      const strongNumber = Math.floor(random() * MAX_STRONG) + 1;
      // 9. Return
      return ok({
        numbers,
        strongNumber,
        appliedFilters: getActiveFilterCount(config),
      });
    }

    lastNumbers = numbers;
  }

  // Best-effort: preserve whitelist and exclude blacklisted numbers when padding
  if (lastNumbers.length < setSize) {
    const seeded = Array.from(new Set([...whitelist, ...lastNumbers]));
    const pool = Array.from({ length: MAX_NUMBER }, (_, i) => i + 1).filter(
      (n) => !seeded.includes(n) && !blacklistSet.has(n),
    );
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    lastNumbers = [...seeded, ...pool.slice(0, setSize - seeded.length)].slice(0, setSize);
  }
  lastNumbers.sort((a, b) => a - b);
  const strongNumber = Math.floor(random() * MAX_STRONG) + 1;
  return ok({
    numbers: lastNumbers,
    strongNumber,
    appliedFilters: getActiveFilterCount(config),
  });
}

export function generateBulk(
  config: FilterConfig,
  count: number,
  draws: DrawResult[],
  setSize: ValidSetSize = 6,
  random: () => number = Math.random,
): Result<FilteredSet[], FilterError> {
  const sets: FilteredSet[] = [];
  const seen = new Set<string>();
  const maxAttempts = count * 5;

  for (let i = 0; i < maxAttempts && sets.length < count; i++) {
    const result = generateFilteredSet(config, setSize, draws, random);
    if (!result.ok) return err(result.error);
    const key = result.data.numbers.join(',');
    if (!seen.has(key)) {
      seen.add(key);
      sets.push(result.data);
    }
  }

  return ok(sets);
}
