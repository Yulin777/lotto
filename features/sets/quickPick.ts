import { getRandomValues } from 'expo-crypto';
import { Result, ok } from '../../lib/result';
import type { ValidSetSize } from './hooks/useSetBuilder';
import { NUMBERS, STRONG_MAX } from '@/lib/gameConstants';

export interface QuickPickResult {
  numbers: number[];
  strongNumber: number;
}

const UINT32_RANGE = 0x1_0000_0000;

/**
 * Uniform random integer in [0, maxExclusive) from a CSPRNG (expo-crypto getRandomValues).
 * Rejection sampling drops values in the last partial block, so there is no modulo bias.
 */
export function secureRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > UINT32_RANGE) {
    throw new RangeError('maxExclusive must be an integer in 1..2^32');
  }
  const limit = UINT32_RANGE - (UINT32_RANGE % maxExclusive);
  const buf = new Uint32Array(1);
  for (;;) {
    const x = getRandomValues(buf)[0];
    if (x < limit) return x % maxExclusive;
  }
}

export function generateQuickPick(setSize: ValidSetSize): Result<QuickPickResult, Error> {
  const pool = [...NUMBERS];
  // Fisher-Yates shuffle with crypto randomness (#66).
  for (let i = pool.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const numbers = pool.slice(0, setSize).sort((a, b) => a - b);
  const strongNumber = secureRandomInt(STRONG_MAX) + 1;
  return ok({ numbers, strongNumber });
}
