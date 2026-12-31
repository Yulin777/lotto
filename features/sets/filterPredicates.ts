import type { DrawResult } from '../../lib/types';
import type { FilterConfig } from './types';

// The acceptance rules a generated set has to pass. Kept separate from the
// generation loop so each rule can be tested on its own (#112).

export type ValidSetSize = 6 | 8 | 10 | 12;

export function hasDrawDependentFilter(config: FilterConfig): boolean {
  return !!(
    config.frequencyBias?.enabled ||
    config.overduePriority?.enabled ||
    config.pairSynergy ||
    config.avoidPastWinners
  );
}

export function checkConsecutive(numbers: number[], maxConsec: number): boolean {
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

export function checkAvoidPastWinners(numbers: number[], winners: DrawResult[] | Set<string>): boolean {
  const key = numbers.slice().sort((a, b) => a - b).join(',');
  // The engine passes a precomputed set so a long history costs one lookup per
  // attempt; a plain draw list still works for callers that have one (#65).
  if (winners instanceof Set) return !winners.has(key);
  for (const draw of winners) {
    if (draw.numbers.slice().sort((a, b) => a - b).join(',') === key) return false;
  }
  return true;
}

export function getRatioTarget(
  ratio: '3:3' | '4:2',
  setSize: ValidSetSize,
): number {
  if (ratio === '3:3') {
    return Math.round(setSize / 2);
  }
  // '4:2' scaled proportionally
  return Math.round((setSize * 2) / 3);
}

export function checkOddEven(numbers: number[], config: FilterConfig, setSize: ValidSetSize): boolean {
  if (config.oddEvenRatio === null || config.oddEvenRatio === 'auto') return true;
  const oddCount = numbers.filter((n) => n % 2 === 1).length;
  const target = getRatioTarget(config.oddEvenRatio, setSize);
  return oddCount === target;
}

export function checkHighLow(numbers: number[], config: FilterConfig, setSize: ValidSetSize): boolean {
  if (config.highLowBalance === null || config.highLowBalance === 'auto') return true;
  const lowCount = numbers.filter((n) => n <= 18).length;
  const target = getRatioTarget(config.highLowBalance, setSize);
  return lowCount === target;
}

export function checkSumRange(numbers: number[], config: FilterConfig): boolean {
  if (!config.sumRange?.enabled) return true;
  const sum = numbers.reduce((a, b) => a + b, 0);
  return sum >= config.sumRange.min && sum <= config.sumRange.max;
}
