import type { PrizeTier } from './paisDrawPrizes.ts';

/**
 * What a systematic (שיטתי) Lotto ticket would have won in one draw (#166).
 *
 * A systematic ticket of k numbers (7 to 12) is every 6-number combination of those
 * numbers, so one draw pays it several times over. Which combinations win is fixed by
 * arithmetic, not by the draw: with m of the k numbers drawn, the combinations that
 * match exactly j of them number C(m, j) * C(k - m, 6 - j). Each of those wins that
 * tier's prize for one winner, so the ticket's total is the sum over j.
 *
 * The strong number is one per ticket, not one per combination: when it matches, every
 * winning combination takes its tier's `+strong` prize instead of the plain one.
 */

/** Prize per winning ticket for each tier, in shekels. A missing tier pays nothing. */
export type TierPrizes = Partial<Record<PrizeTier, number>>;

export interface SystematicPrizeRow {
  /** How many of the ticket's numbers came up: 0 to 6. */
  matches: number;
  /** Combinations on the ticket that win something at this many matches. */
  winningCombinations: number;
  /** What the whole ticket would have won. */
  prize: number;
}

/** n choose k, exact for the sizes a Lotto ticket uses. */
export function choose(n: number, k: number): number {
  if (k < 0 || n < 0 || k > n) return 0;
  const kk = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= kk; i++) {
    result = (result * (n - kk + i)) / i;
  }
  return Math.round(result);
}

/** How many 6-number combinations a ticket of `numbers` numbers holds. */
export function ticketCombinations(numbers: number): number {
  return choose(numbers, 6);
}

/**
 * The prize for a ticket of `numbers` numbers in a draw where `matches` of them came up.
 * `strongMatched` says whether the ticket's strong number was drawn.
 */
export function systematicPrize(
  numbers: number,
  matches: number,
  strongMatched: boolean,
  prizes: TierPrizes,
): { winningCombinations: number; prize: number } {
  const drawn = Math.min(matches, 6);
  let winningCombinations = 0;
  let prize = 0;

  for (let j = 3; j <= 6; j++) {
    // j of the drawn numbers on this ticket, and the rest of the combination from the
    // numbers that were not drawn. Both factors have to be possible for a ticket this size.
    const count = choose(drawn, j) * choose(numbers - drawn, 6 - j);
    if (count === 0) continue;
    const tier = tierFor(j, strongMatched);
    const perWinner = prizes[tier] ?? 0;
    winningCombinations += count;
    prize += count * perWinner;
  }

  return { winningCombinations, prize };
}

/** The table the Results screen shows: one row per number of matches that can pay. */
export function systematicPrizeTable(
  numbers: number,
  strongMatched: boolean,
  prizes: TierPrizes,
): SystematicPrizeRow[] {
  const rows: SystematicPrizeRow[] = [];
  for (let matches = 3; matches <= 6; matches++) {
    const { winningCombinations, prize } = systematicPrize(numbers, matches, strongMatched, prizes);
    rows.push({ matches, winningCombinations, prize });
  }
  return rows;
}

/** `'6+strong'` for a match with the strong number, `'6'` without. */
function tierFor(matches: number, strongMatched: boolean): PrizeTier {
  return (strongMatched ? `${matches}+strong` : String(matches)) as PrizeTier;
}
