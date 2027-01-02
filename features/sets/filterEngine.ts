import { Result, ok, err } from '../../lib/result';
import type { DrawResult } from '../../lib/types';
import type { FilterConfig, FilteredSet, FilterError } from './types';
import { getActiveFilterCount } from './types';
import { MAX_NUMBER, REFERENCE_WINDOW, computeCoOccurrence, computeFrequencies, computeOverdue, weightedSelect } from './filterStats';
import { secureRandomInt } from './quickPick';
import { STRONG_MAX } from '@/lib/gameConstants';
import {
  hasDrawDependentFilter,
  checkConsecutive,
  checkAvoidPastWinners,
  checkOddEven,
  checkHighLow,
  checkSumRange,
  type ValidSetSize,
} from './filterPredicates';

export const PRIMES = new Set([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37]);

const MAX_STRONG = STRONG_MAX;
/** Bound for the fraction weighted selection needs; the int source is uniform below it. */
const FRACTION_BOUND = 2 ** 32;

/** An integer source in [0, maxExclusive): the CSPRNG by default, seeded in tests. */
export type RandomInt = (maxExclusive: number) => number;
const MAX_RETRY = 100;

// Draw statistics and acceptance rules live in filterStats.ts and filterPredicates.ts;
// re-exported here so existing imports from the engine keep working (#112).
export { computeFrequencies, computeOverdue, computeCoOccurrence, weightedSelect, MAX_NUMBER } from './filterStats';

// --- Main ---

/** The set of past winning combinations, sorted, for "Avoid Past Winners". */
function pastWinnerKeys(draws: DrawResult[]): Set<string> {
  return new Set(draws.map((draw) => draw.numbers.slice().sort((a, b) => a - b).join(',')));
}

export function generateFilteredSet(
  config: FilterConfig,
  setSize: ValidSetSize,
  draws: DrawResult[],
  randomInt: RandomInt = secureRandomInt,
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
      const j = randomInt(i + 1);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const numbers = pool.slice(0, setSize).sort((a, b) => a - b);
    const strongNumber = randomInt(MAX_STRONG) + 1;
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
    // Weighted selection needs a fraction, not a bound; the same source produces it,
    // so there is still exactly one injected randomness source per call.
    const fraction = () => randomInt(FRACTION_BOUND) / FRACTION_BOUND;
    const randomPicks = weightedSelect(baseWeights, remainingSlots, fraction, coOccurrence, draws.length);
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
      const strongNumber = randomInt(MAX_STRONG) + 1;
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
      const j = randomInt(i + 1);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    lastNumbers = [...seeded, ...pool.slice(0, setSize - seeded.length)].slice(0, setSize);
  }
  lastNumbers.sort((a, b) => a - b);
  const strongNumber = randomInt(MAX_STRONG) + 1;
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
  randomInt: RandomInt = secureRandomInt,
): Result<FilteredSet[], FilterError> {
  const sets: FilteredSet[] = [];
  const seen = new Set<string>();
  const maxAttempts = count * 5;

  for (let i = 0; i < maxAttempts && sets.length < count; i++) {
    const result = generateFilteredSet(config, setSize, draws, randomInt);
    if (!result.ok) return err(result.error);
    const key = result.data.numbers.join(',');
    if (!seen.has(key)) {
      seen.add(key);
      sets.push(result.data);
    }
  }

  return ok(sets);
}
