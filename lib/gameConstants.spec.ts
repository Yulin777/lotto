import { LOTTO_MIN, LOTTO_MAX, STRONG_MIN, STRONG_MAX, NUMBERS } from './gameConstants';
import {
  LOTTO_MAX as ANALYTICS_LOTTO_MAX,
  NUMBERS as ANALYTICS_NUMBERS,
} from './analyticsTypes';
import { MAX_NUMBER } from '@/features/sets/filterStats';

/**
 * One spelling of the game's numbers (#67): the aliases other modules keep
 * for their importers must be the same values, not re-declared copies that
 * can drift.
 */
describe('gameConstants (#67)', () => {
  it('pins the pool and strong ranges', () => {
    expect(LOTTO_MIN).toBe(1);
    expect(LOTTO_MAX).toBe(37);
    expect(STRONG_MIN).toBe(1);
    expect(STRONG_MAX).toBe(7);
    expect(NUMBERS).toHaveLength(37);
    expect(NUMBERS[0]).toBe(1);
    expect(NUMBERS[36]).toBe(37);
  });

  it('analyticsTypes re-exports the same constants for the edge functions', () => {
    expect(ANALYTICS_LOTTO_MAX).toBe(LOTTO_MAX);
    expect(ANALYTICS_NUMBERS).toBe(NUMBERS);
  });

  it('filterStats MAX_NUMBER is the same pool size', () => {
    expect(MAX_NUMBER).toBe(LOTTO_MAX);
  });
});
