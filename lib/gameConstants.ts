/**
 * The game's numbers, in one place (#67).
 *
 * 37 and 7 were re-declared in five modules (LOTTO_MAX, MAX_NUMBER,
 * TOTAL_NUMBERS, NUMBER_MAX, STRONG_MAX, MAX_STRONG, plus bare literals in
 * the overdue loop and the heatmap), so a pool change would have meant
 * hunting every spelling. Layout column counts that happen to be 7
 * (COLS/COLUMNS) are not game constants and stay local to their grids.
 *
 * `lib/analyticsTypes.ts` re-exports LOTTO_MIN/LOTTO_MAX/NUMBERS from here
 * because the edge functions import them from there with a `.ts` extension.
 */
export const LOTTO_MIN = 1;
export const LOTTO_MAX = 37;
export const STRONG_MIN = 1;
export const STRONG_MAX = 7;

/** Every regular number, 1..37. */
export const NUMBERS: readonly number[] = Array.from(
  { length: LOTTO_MAX - LOTTO_MIN + 1 },
  (_, i) => i + LOTTO_MIN,
);
