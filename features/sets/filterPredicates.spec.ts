import {
  checkAvoidPastWinners,
  checkConsecutive,
  checkHighLow,
  checkOddEven,
  checkSumRange,
  getRatioTarget,
  hasDrawDependentFilter,
} from './filterPredicates';
import { DEFAULT_FILTER_CONFIG } from './types';
import type { DrawResult } from '../../lib/types';

const draw = (numbers: number[]): DrawResult =>
  ({ drawNumber: 1, date: '2026-12-29', numbers, strongNumber: 1 }) as DrawResult;

describe('checkConsecutive', () => {
  test('rejects a run longer than the limit', () => {
    expect(checkConsecutive([1, 2, 3, 4, 10, 20], 3)).toBe(false);
  });

  test('accepts runs at the limit, whatever the input order', () => {
    expect(checkConsecutive([10, 2, 1, 3, 20, 21], 3)).toBe(true);
  });
});

describe('checkAvoidPastWinners', () => {
  test('rejects a set that matches a stored draw exactly', () => {
    expect(checkAvoidPastWinners([3, 1, 2, 4, 5, 6], [draw([1, 2, 3, 4, 5, 6])])).toBe(false);
  });

  test('accepts a set that differs from every stored draw', () => {
    expect(checkAvoidPastWinners([1, 2, 3, 4, 5, 7], [draw([1, 2, 3, 4, 5, 6])])).toBe(true);
  });
});

describe('checkOddEven', () => {
  test('3:3 asks for half odd in a six-number set', () => {
    expect(getRatioTarget('3:3', 6)).toBe(3);
    expect(checkOddEven([1, 3, 5, 2, 4, 6], { ...DEFAULT_FILTER_CONFIG, oddEvenRatio: '3:3' }, 6)).toBe(true);
    expect(checkOddEven([1, 3, 2, 4, 6, 8], { ...DEFAULT_FILTER_CONFIG, oddEvenRatio: '3:3' }, 6)).toBe(false);
  });

  test('4:2 asks for two thirds odd', () => {
    expect(getRatioTarget('4:2', 6)).toBe(4);
    expect(getRatioTarget('4:2', 12)).toBe(8);
  });

  test('auto and null accept anything', () => {
    expect(checkOddEven([1, 2, 3, 4, 5, 6], { ...DEFAULT_FILTER_CONFIG, oddEvenRatio: 'auto' }, 6)).toBe(true);
    expect(checkOddEven([1, 2, 3, 4, 5, 6], DEFAULT_FILTER_CONFIG, 6)).toBe(true);
  });
});

describe('checkHighLow', () => {
  test('counts 18 and below as low', () => {
    const config = { ...DEFAULT_FILTER_CONFIG, highLowBalance: '3:3' as const };
    expect(checkHighLow([1, 18, 2, 30, 31, 37], config, 6)).toBe(true);
    expect(checkHighLow([1, 2, 3, 4, 30, 37], config, 6)).toBe(false);
  });
});

describe('checkSumRange', () => {
  test('accepts sums inside the range and rejects sums outside it', () => {
    const config = { ...DEFAULT_FILTER_CONFIG, sumRange: { enabled: true, min: 100, max: 130 } };
    expect(checkSumRange([10, 20, 30, 40, 1, 2], config)).toBe(true); // 103
    expect(checkSumRange([1, 2, 3, 4, 5, 6], config)).toBe(false); // 21
  });

  test('a disabled range accepts anything', () => {
    const config = { ...DEFAULT_FILTER_CONFIG, sumRange: { enabled: false, min: 100, max: 130 } };
    expect(checkSumRange([1, 2, 3, 4, 5, 6], config)).toBe(true);
  });
});

describe('hasDrawDependentFilter', () => {
  test('is true for the filters that read the draw history', () => {
    expect(hasDrawDependentFilter({ ...DEFAULT_FILTER_CONFIG, frequencyBias: { enabled: true, value: 0.5 } })).toBe(true);
    expect(hasDrawDependentFilter({ ...DEFAULT_FILTER_CONFIG, overduePriority: { enabled: true, intensity: 0.5 } })).toBe(true);
    expect(hasDrawDependentFilter({ ...DEFAULT_FILTER_CONFIG, pairSynergy: true })).toBe(true);
    expect(hasDrawDependentFilter({ ...DEFAULT_FILTER_CONFIG, avoidPastWinners: true })).toBe(true);
  });

  test('is false when only self-contained filters are on', () => {
    expect(
      hasDrawDependentFilter({ ...DEFAULT_FILTER_CONFIG, sumRange: { enabled: true, min: 100, max: 130 }, primeBias: true }),
    ).toBe(false);
  });
});
