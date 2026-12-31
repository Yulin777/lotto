import type { FilterConfig } from '../features/sets/types.ts';

/** Normalized draw result from Pais.co.il */
export interface DrawResult {
  drawNumber: number;
  date: string;          // ISO 8601: "2026-03-17"
  time: string;          // "23:10"
  numbers: number[];     // sorted ascending, length 6, range 1-37
  strongNumber: number;  // range 1-7
  totalPrizes: number;   // in shekels
}

/** User's saved lotto set */
export interface LottoSet {
  id: string;            // UUID
  userId: string;
  numbers: number[];
  strongNumber: number;
  setSize: 6 | 8 | 10 | 12;
  isDoubleLotto: boolean;
  isPinned: boolean;
  source: SetSource;
  filterConfig: FilterConfig | null;
  createdAt: string;     // ISO 8601
}

export type SetSource = 'manual' | 'quick_pick' | 'smart_pick';

/** Persisted match row from matches table (camelCase) */
export interface Match {
  id: string;
  setId: string;
  drawNumber: number;
  matchedNumbers: number[];
  strongMatched: boolean;
  bestMatchCount: number;
  bestCombination: number[] | null;
  percentile: number;
  revealed: boolean;
  createdAt: string;
}

/** Result of comparing a saved set against a draw */
export interface MatchResult {
  matchedNumbers: number[];          // sorted ascending, subset of draw.numbers
  strongMatched: boolean;
  bestMatchCount: number;            // 0-6
  bestCombination: number[] | null;  // null for standard (6), number[6] for systematic
}
