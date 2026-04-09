import type { LottoSet, Match } from '@/lib/types';

export type RevealPhase =
  | 'idle'
  | 'expanding'
  | 'revealingNumbers'
  | 'pause'
  | 'revealingStrong'
  | 'summary'
  | 'done';

export interface RevealState {
  phase: RevealPhase;
  set: LottoSet;
  match: Match;
  /** Index of the next regular number to reveal (0-based). Only meaningful during revealingNumbers. */
  numberIndex: number;
  /** Which regular numbers have been revealed so far (indices into bestCombination or set.numbers). */
  revealedNumbers: number[];
  /** Whether the strong number has been revealed. */
  strongRevealed: boolean;
}

/** The 6 numbers to reveal: bestCombination for systematic sets, first 6 of set.numbers for standard. */
export function getRevealNumbers(state: RevealState): number[] {
  return state.match.bestCombination ?? state.set.numbers.slice(0, 6);
}

export function createInitialState(set: LottoSet, match: Match): RevealState {
  return {
    phase: 'idle',
    set,
    match,
    numberIndex: 0,
    revealedNumbers: [],
    strongRevealed: false,
  };
}

/**
 * Pure state machine transition. Returns the next state.
 * Each call advances one step in the reveal choreography.
 */
export function advance(state: RevealState): RevealState {
  switch (state.phase) {
    case 'idle':
      return { ...state, phase: 'expanding' };

    case 'expanding':
      return { ...state, phase: 'revealingNumbers', numberIndex: 0 };

    case 'revealingNumbers': {
      const numbers = getRevealNumbers(state);
      const currentNumber = numbers[state.numberIndex];
      const nextRevealed = [...state.revealedNumbers, currentNumber];
      const nextIndex = state.numberIndex + 1;

      if (nextIndex >= numbers.length) {
        // All regular numbers revealed, move to pause
        return {
          ...state,
          revealedNumbers: nextRevealed,
          numberIndex: nextIndex,
          phase: 'pause',
        };
      }

      return {
        ...state,
        revealedNumbers: nextRevealed,
        numberIndex: nextIndex,
      };
    }

    case 'pause':
      return { ...state, phase: 'revealingStrong' };

    case 'revealingStrong':
      return { ...state, strongRevealed: true, phase: 'summary' };

    case 'summary':
      return { ...state, phase: 'done' };

    case 'done':
      return state;
  }
}

/** Check if a revealed number is a match against the draw's matched numbers. */
export function isNumberMatch(number: number, match: Match): boolean {
  return match.matchedNumbers.includes(number);
}

/** Total number of advance() calls from idle to done. */
export function getTotalSteps(set: LottoSet): number {
  const regularCount = set.setSize <= 6 ? 6 : 6; // always reveal 6 numbers
  // idle->expanding(1) + expanding->revealingNumbers(1) + N reveals + pause(1) + strong(1) + summary(1) + done(1)
  return 1 + 1 + regularCount + 1 + 1 + 1 + 1;
}

/**
 * Skip directly to the final state (for Reduce Motion).
 */
export function skipToEnd(set: LottoSet, match: Match): RevealState {
  const numbers = match.bestCombination ?? set.numbers.slice(0, 6);
  return {
    phase: 'done',
    set,
    match,
    numberIndex: numbers.length,
    revealedNumbers: [...numbers],
    strongRevealed: true,
  };
}
