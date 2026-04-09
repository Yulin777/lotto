import {
  createInitialState,
  advance,
  skipToEnd,
  getRevealNumbers,
  isNumberMatch,
  type RevealState,
} from './revealStateMachine';
import type { LottoSet, Match } from '@/lib/types';

const mockSet: LottoSet = {
  id: 'set-1',
  userId: 'user-1',
  numbers: [1, 7, 14, 21, 28, 35],
  strongNumber: 3,
  setSize: 6,
  isDoubleLotto: false,
  isPinned: false,
  source: 'manual',
  filterConfig: null,
  createdAt: '2026-04-06T12:00:00.000Z',
};

const mockMatch: Match = {
  id: 'match-1',
  setId: 'set-1',
  drawNumber: 3900,
  matchedNumbers: [7, 21, 35],
  strongMatched: true,
  bestMatchCount: 3,
  bestCombination: null,
  percentile: 97,
  revealed: false,
  createdAt: '2026-04-06T12:00:00.000Z',
};

const systematicSet: LottoSet = {
  ...mockSet,
  numbers: [1, 7, 14, 21, 28, 35, 36, 37],
  setSize: 8,
};

const systematicMatch: Match = {
  ...mockMatch,
  bestCombination: [1, 7, 14, 21, 28, 35],
};

describe('revealStateMachine', () => {
  describe('createInitialState', () => {
    it('starts in idle phase', () => {
      const state = createInitialState(mockSet, mockMatch);
      expect(state.phase).toBe('idle');
      expect(state.numberIndex).toBe(0);
      expect(state.revealedNumbers).toEqual([]);
      expect(state.strongRevealed).toBe(false);
    });
  });

  describe('advance', () => {
    it('transitions idle -> expanding', () => {
      const state = createInitialState(mockSet, mockMatch);
      const next = advance(state);
      expect(next.phase).toBe('expanding');
    });

    it('transitions expanding -> revealingNumbers', () => {
      let state = createInitialState(mockSet, mockMatch);
      state = advance(state); // idle -> expanding
      state = advance(state); // expanding -> revealingNumbers
      expect(state.phase).toBe('revealingNumbers');
      expect(state.numberIndex).toBe(0);
    });

    it('reveals numbers one at a time', () => {
      let state = createInitialState(mockSet, mockMatch);
      state = advance(state); // idle -> expanding
      state = advance(state); // expanding -> revealingNumbers

      // Reveal first number
      state = advance(state);
      expect(state.phase).toBe('revealingNumbers');
      expect(state.numberIndex).toBe(1);
      expect(state.revealedNumbers).toEqual([1]);

      // Reveal second number
      state = advance(state);
      expect(state.numberIndex).toBe(2);
      expect(state.revealedNumbers).toEqual([1, 7]);
    });

    it('transitions to pause after all numbers revealed', () => {
      let state = createInitialState(mockSet, mockMatch);
      state = advance(state); // idle -> expanding
      state = advance(state); // expanding -> revealingNumbers

      // Reveal all 6 numbers
      for (let i = 0; i < 6; i++) {
        state = advance(state);
      }

      expect(state.phase).toBe('pause');
      expect(state.revealedNumbers).toEqual([1, 7, 14, 21, 28, 35]);
    });

    it('transitions pause -> revealingStrong -> summary -> done', () => {
      let state = createInitialState(mockSet, mockMatch);
      state = advance(state); // idle -> expanding
      state = advance(state); // expanding -> revealingNumbers
      for (let i = 0; i < 6; i++) state = advance(state); // reveal all numbers

      state = advance(state); // pause -> revealingStrong
      expect(state.phase).toBe('revealingStrong');

      state = advance(state); // revealingStrong -> summary
      expect(state.phase).toBe('summary');
      expect(state.strongRevealed).toBe(true);

      state = advance(state); // summary -> done
      expect(state.phase).toBe('done');
    });

    it('stays in done phase', () => {
      let state = createInitialState(mockSet, mockMatch);
      // Advance all the way to done
      state = advance(state); // expanding
      state = advance(state); // revealingNumbers
      for (let i = 0; i < 6; i++) state = advance(state);
      state = advance(state); // revealingStrong
      state = advance(state); // summary
      state = advance(state); // done

      const again = advance(state);
      expect(again.phase).toBe('done');
    });
  });

  describe('getRevealNumbers', () => {
    it('returns set numbers for standard set', () => {
      const state = createInitialState(mockSet, mockMatch);
      expect(getRevealNumbers(state)).toEqual([1, 7, 14, 21, 28, 35]);
    });

    it('returns bestCombination for systematic set', () => {
      const state = createInitialState(systematicSet, systematicMatch);
      expect(getRevealNumbers(state)).toEqual([1, 7, 14, 21, 28, 35]);
    });
  });

  describe('isNumberMatch', () => {
    it('returns true for matched numbers', () => {
      expect(isNumberMatch(7, mockMatch)).toBe(true);
      expect(isNumberMatch(21, mockMatch)).toBe(true);
    });

    it('returns false for non-matched numbers', () => {
      expect(isNumberMatch(1, mockMatch)).toBe(false);
      expect(isNumberMatch(14, mockMatch)).toBe(false);
    });
  });

  describe('skipToEnd', () => {
    it('returns done state with all revealed', () => {
      const state = skipToEnd(mockSet, mockMatch);
      expect(state.phase).toBe('done');
      expect(state.revealedNumbers).toEqual([1, 7, 14, 21, 28, 35]);
      expect(state.strongRevealed).toBe(true);
      expect(state.numberIndex).toBe(6);
    });

    it('uses bestCombination for systematic set', () => {
      const state = skipToEnd(systematicSet, systematicMatch);
      expect(state.revealedNumbers).toEqual([1, 7, 14, 21, 28, 35]);
    });
  });
});
