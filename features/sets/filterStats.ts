import type { DrawResult } from '../../lib/types';
import { LOTTO_MAX } from '@/lib/gameConstants';

// Draw statistics the filter engine weighs candidates with (#112).

/** The regular-number pool size; the constant itself lives in lib/gameConstants (#67). */
export const MAX_NUMBER = LOTTO_MAX;

export const REFERENCE_WINDOW = 50;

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
