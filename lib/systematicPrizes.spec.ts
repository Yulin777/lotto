import { choose, ticketCombinations, systematicPrize, systematicPrizeTable } from './systematicPrizes';

// Payouts from draw 3999, as stored from the Pais page.
const PRIZES = {
  '6+strong': 10_000_000,
  '6': 125_000,
  '5+strong': 4_819,
  '5': 963,
  '4+strong': 211,
  '4': 79,
  '3+strong': 54,
  '3': 15,
} as const;

describe('choose', () => {
  it('counts combinations', () => {
    expect(choose(6, 6)).toBe(1);
    expect(choose(7, 6)).toBe(7);
    expect(choose(8, 6)).toBe(28);
    expect(choose(10, 6)).toBe(210);
    expect(choose(12, 6)).toBe(924);
  });

  it('returns zero for an impossible choice', () => {
    expect(choose(4, 6)).toBe(0);
    expect(choose(6, 7)).toBe(0);
    expect(choose(-1, 6)).toBe(0);
  });
});

describe('ticketCombinations', () => {
  it('is one ticket for six numbers and C(k,6) for a systematic one', () => {
    expect(ticketCombinations(6)).toBe(1);
    expect(ticketCombinations(8)).toBe(28);
    expect(ticketCombinations(12)).toBe(924);
  });
});

describe('systematicPrize', () => {
  it('pays a plain ticket only for its own six numbers', () => {
    expect(systematicPrize(6, 3, false, PRIZES)).toEqual({ winningCombinations: 1, prize: 15 });
    expect(systematicPrize(6, 4, false, PRIZES)).toEqual({ winningCombinations: 1, prize: 79 });
    expect(systematicPrize(6, 6, false, PRIZES)).toEqual({ winningCombinations: 1, prize: 125_000 });
  });

  it('pays nothing below three matches', () => {
    expect(systematicPrize(8, 2, false, PRIZES)).toEqual({ winningCombinations: 0, prize: 0 });
  });

  it('counts every winning combination of a seven-number ticket with five matches', () => {
    // With 5 of 7 drawn: C(5,3)*C(2,3)=0 threes, C(5,4)*C(2,2)=5 fours, C(5,5)*C(2,1)=2 fives.
    const result = systematicPrize(7, 5, false, PRIZES);
    expect(result.winningCombinations).toBe(7);
    expect(result.prize).toBe(5 * 79 + 2 * 963);
  });

  it('counts a twelve-number ticket the same way', () => {
    // 4 of 12 drawn: C(4,3)*C(8,3)=4*56=224 threes, C(4,4)*C(8,2)=28 fours.
    const result = systematicPrize(12, 4, false, PRIZES);
    expect(result.winningCombinations).toBe(252);
    expect(result.prize).toBe(224 * 15 + 28 * 79);
  });

  it('pays the +strong tier instead of the plain one when the strong number matched', () => {
    const plain = systematicPrize(6, 5, false, PRIZES);
    const strong = systematicPrize(6, 5, true, PRIZES);
    expect(plain.prize).toBe(963);
    expect(strong.prize).toBe(4_819);
  });

  it('pays nothing for a tier with no stored prize', () => {
    expect(systematicPrize(6, 3, false, {}).prize).toBe(0);
  });

  it('never claims more winning combinations than the ticket holds', () => {
    for (let numbers = 6; numbers <= 12; numbers++) {
      for (let matches = 3; matches <= 6; matches++) {
        const { winningCombinations } = systematicPrize(numbers, matches, false, PRIZES);
        expect(winningCombinations).toBeLessThanOrEqual(ticketCombinations(numbers));
      }
    }
  });
});

describe('systematicPrizeTable', () => {
  it('has one row per paying match count, three to six', () => {
    const rows = systematicPrizeTable(8, false, PRIZES);
    expect(rows.map((r) => r.matches)).toEqual([3, 4, 5, 6]);
    expect(rows.every((r) => r.winningCombinations > 0)).toBe(true);
  });

  it('grows with the number of matches', () => {
    const rows = systematicPrizeTable(10, false, PRIZES);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i].prize).toBeGreaterThan(rows[i - 1].prize);
    }
  });
});
