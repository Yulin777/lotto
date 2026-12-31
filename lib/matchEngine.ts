import { ok, err, type Result } from './result.ts';
import type { DrawResult, MatchResult } from './types.ts';

export interface SetInput {
  numbers: number[];
  strongNumber: number;
  setSize: 6 | 8 | 10 | 12;
}

function combinations(arr: number[], k: number): number[][] {
  const result: number[][] = [];
  const combo: number[] = new Array(k);

  function generate(start: number, depth: number) {
    if (depth === k) {
      result.push([...combo]);
      return;
    }
    for (let i = start; i <= arr.length - (k - depth); i++) {
      combo[depth] = arr[i];
      generate(i + 1, depth + 1);
    }
  }

  generate(0, 0);
  return result;
}

function countMatches(combo: number[], drawNumbers: number[]): number {
  const drawSet = new Set(drawNumbers);
  let count = 0;
  for (const n of combo) {
    if (drawSet.has(n)) count++;
  }
  return count;
}

export function computeMatch(set: SetInput, draw: DrawResult): Result<MatchResult, Error> {
  if (!set.numbers || set.numbers.length === 0) {
    return err(new Error('Set has no numbers'));
  }

  if (set.numbers.length < 6) {
    return err(new Error('Set must have at least 6 numbers'));
  }

  if (set.numbers.length !== set.setSize) {
    return err(new Error(`Set numbers length (${set.numbers.length}) does not match setSize (${set.setSize})`));
  }

  const strongMatched = set.strongNumber === draw.strongNumber;

  if (set.setSize === 6) {
    const drawSet = new Set(draw.numbers);
    const matchedNumbers = set.numbers.filter((n) => drawSet.has(n)).sort((a, b) => a - b);

    return ok({
      matchedNumbers,
      strongMatched,
      bestMatchCount: matchedNumbers.length,
      bestCombination: null,
    });
  }

  // Systematic: evaluate all C(N,6) combinations
  const sorted = [...set.numbers].sort((a, b) => a - b);
  const combos = combinations(sorted, 6);

  let bestCount = -1;
  let bestCombo: number[] = combos[0];
  let bestMatched: number[] = [];

  const drawSet = new Set(draw.numbers);

  for (const combo of combos) {
    const matched = combo.filter((n) => drawSet.has(n));
    if (matched.length > bestCount) {
      bestCount = matched.length;
      bestCombo = combo;
      bestMatched = matched;
    }
    // First combo with best count wins (lexicographic order guaranteed by sorted input)
  }

  return ok({
    matchedNumbers: bestMatched.sort((a, b) => a - b),
    strongMatched,
    bestMatchCount: bestCount,
    bestCombination: bestCombo,
  });
}
