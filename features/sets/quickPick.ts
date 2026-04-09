import { Result, ok } from '../../lib/result';
import type { ValidSetSize } from './hooks/useSetBuilder';

export interface QuickPickResult {
  numbers: number[];
  strongNumber: number;
}

export function generateQuickPick(setSize: ValidSetSize): Result<QuickPickResult, Error> {
  const pool = Array.from({ length: 37 }, (_, i) => i + 1);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const numbers = pool.slice(0, setSize).sort((a, b) => a - b);
  const strongNumber = Math.floor(Math.random() * 7) + 1;
  return ok({ numbers, strongNumber });
}
