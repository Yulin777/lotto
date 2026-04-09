import { computeMatch, type SetInput } from './matchEngine';
import type { DrawResult } from './types';

const draw: DrawResult = {
  drawNumber: 3907,
  date: '2026-03-17',
  time: '23:10',
  numbers: [3, 7, 15, 22, 29, 34],
  strongNumber: 5,
  totalPrizes: 12000000,
};

function makeSet(numbers: number[], strongNumber: number, setSize: 6 | 8 | 10 | 12 = 6): SetInput {
  return { numbers, strongNumber, setSize };
}

describe('computeMatch', () => {
  describe('standard 6-number sets', () => {
    it('returns 0/6 when no numbers match', () => {
      const result = computeMatch(makeSet([1, 2, 4, 8, 11, 36], 1), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.matchedNumbers).toEqual([]);
      expect(result.data.strongMatched).toBe(false);
      expect(result.data.bestMatchCount).toBe(0);
      expect(result.data.bestCombination).toBeNull(); // null for standard 6-number sets
    });

    it('always returns bestCombination as null for standard sets', () => {
      const result = computeMatch(makeSet([3, 7, 15, 22, 29, 34], 5), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.bestCombination).toBeNull();
    });

    it('returns 1/6 match', () => {
      const result = computeMatch(makeSet([3, 1, 2, 4, 8, 11], 1), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.matchedNumbers).toEqual([3]);
      expect(result.data.bestMatchCount).toBe(1);
    });

    it('returns 2/6 match', () => {
      const result = computeMatch(makeSet([3, 7, 1, 2, 4, 8], 1), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.matchedNumbers).toEqual([3, 7]);
      expect(result.data.bestMatchCount).toBe(2);
    });

    it('returns 3/6 match', () => {
      const result = computeMatch(makeSet([3, 7, 15, 1, 2, 4], 1), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.matchedNumbers).toEqual([3, 7, 15]);
      expect(result.data.bestMatchCount).toBe(3);
    });

    it('returns 4/6 match', () => {
      const result = computeMatch(makeSet([3, 7, 15, 22, 1, 2], 1), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.matchedNumbers).toEqual([3, 7, 15, 22]);
      expect(result.data.bestMatchCount).toBe(4);
    });

    it('returns 5/6 match', () => {
      const result = computeMatch(makeSet([3, 7, 15, 22, 29, 1], 1), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.matchedNumbers).toEqual([3, 7, 15, 22, 29]);
      expect(result.data.bestMatchCount).toBe(5);
    });

    it('returns 6/6 match', () => {
      const result = computeMatch(makeSet([3, 7, 15, 22, 29, 34], 1), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.matchedNumbers).toEqual([3, 7, 15, 22, 29, 34]);
      expect(result.data.bestMatchCount).toBe(6);
    });

    it('returns 6/6 + strong for perfect match', () => {
      const result = computeMatch(makeSet([3, 7, 15, 22, 29, 34], 5), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.matchedNumbers).toEqual([3, 7, 15, 22, 29, 34]);
      expect(result.data.strongMatched).toBe(true);
      expect(result.data.bestMatchCount).toBe(6);
    });

    it('detects strong number match', () => {
      const result = computeMatch(makeSet([1, 2, 4, 8, 11, 36], 5), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.strongMatched).toBe(true);
      expect(result.data.bestMatchCount).toBe(0);
    });

    it('detects strong number miss', () => {
      const result = computeMatch(makeSet([3, 7, 15, 1, 2, 4], 1), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.strongMatched).toBe(false);
    });

    it('strong-only match (0 regular + strong)', () => {
      const result = computeMatch(makeSet([1, 2, 4, 8, 11, 36], 5), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.matchedNumbers).toEqual([]);
      expect(result.data.strongMatched).toBe(true);
      expect(result.data.bestMatchCount).toBe(0);
    });

    it('returns matched numbers sorted ascending', () => {
      const result = computeMatch(makeSet([34, 3, 22, 7, 1, 2], 1), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.matchedNumbers).toEqual([3, 7, 22, 34]);
    });
  });

  describe('systematic sets', () => {
    it('evaluates 8-number set (C(8,6)=28 combinations)', () => {
      // Set includes 4 matching numbers: 3, 7, 15, 22 plus 4 non-matching
      const result = computeMatch(makeSet([3, 7, 15, 22, 1, 2, 4, 8], 1, 8), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.bestMatchCount).toBe(4);
      expect(result.data.bestCombination).not.toBeNull();
      expect(result.data.bestCombination!.length).toBe(6);
      // Best combo should include all 4 matching numbers
      expect(result.data.bestCombination).toContain(3);
      expect(result.data.bestCombination).toContain(7);
      expect(result.data.bestCombination).toContain(15);
      expect(result.data.bestCombination).toContain(22);
    });

    it('evaluates 10-number set (C(10,6)=210 combinations)', () => {
      const result = computeMatch(makeSet([3, 7, 15, 22, 29, 1, 2, 4, 8, 11], 5, 10), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.bestMatchCount).toBe(5);
      expect(result.data.strongMatched).toBe(true);
      expect(result.data.bestCombination).not.toBeNull();
    });

    it('evaluates 12-number set (C(12,6)=924 combinations)', () => {
      const result = computeMatch(makeSet([3, 7, 15, 22, 29, 34, 1, 2, 4, 8, 11, 36], 5, 12), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.bestMatchCount).toBe(6);
      expect(result.data.bestCombination).toEqual([3, 7, 15, 22, 29, 34]);
    });

    it('picks lexicographically first combination on tie', () => {
      // 2 matching numbers (3, 7) + 6 non-matching = many combos with 2/6
      const result = computeMatch(makeSet([3, 7, 1, 2, 4, 8, 11, 36], 1, 8), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.bestMatchCount).toBe(2);
      // Lexicographically first combo with both 3 and 7 is [1, 2, 3, 4, 7, 8]
      expect(result.data.bestCombination).toEqual([1, 2, 3, 4, 7, 8]);
    });

    it('12-number set with tie-breaking across many combos', () => {
      // Only 1 matching number (3), 11 non-matching
      const result = computeMatch(makeSet([3, 1, 2, 4, 8, 9, 10, 11, 12, 13, 14, 16], 1, 12), draw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.data.bestMatchCount).toBe(1);
      // Lexicographically first combo containing 3 is [1, 2, 3, 4, 8, 9]
      expect(result.data.bestCombination).toEqual([1, 2, 3, 4, 8, 9]);
    });
  });

  describe('error handling', () => {
    it('returns error for empty numbers', () => {
      const result = computeMatch(makeSet([], 1), draw);
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error.message).toContain('no numbers');
    });

    it('returns error for setSize mismatch', () => {
      const result = computeMatch(makeSet([1, 2, 3, 4, 5, 6, 7], 1, 8), draw);
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error.message).toContain('does not match');
    });

    it('returns error for fewer than 6 numbers', () => {
      const result = computeMatch(makeSet([1, 2, 3, 4, 5], 1), draw);
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.error.message).toContain('at least 6');
    });

    it('returns Result type shape', () => {
      const success = computeMatch(makeSet([1, 2, 4, 8, 11, 36], 1), draw);
      expect(success).toHaveProperty('ok');
      expect(success).toHaveProperty('data');

      const failure = computeMatch(makeSet([], 1), draw);
      expect(failure).toHaveProperty('ok');
      expect(failure).toHaveProperty('error');
    });
  });
});
