import { buildPrizeTierViews, tierParts } from './prizeTiers';
import type { PrizeRow, PrizeStatRow } from './prizeTiers';

const row = (tier: string, winners: number, prize: number, game = 'lotto'): PrizeRow => ({
  game,
  tier,
  winners,
  prize_per_winner: prize,
});

const stat = (tier: string, draws: number, median: number, game = 'lotto'): PrizeStatRow => ({
  game,
  tier,
  draws_with_winners: draws,
  median_prize: median,
});

describe('tierParts', () => {
  it('splits a strong tier into its count and the strong flag', () => {
    expect(tierParts('6+strong')).toEqual({ count: 6, strong: true });
    expect(tierParts('4+strong')).toEqual({ count: 4, strong: true });
  });

  it('reads a plain tier as a count without the strong number', () => {
    expect(tierParts('6')).toEqual({ count: 6, strong: false });
    expect(tierParts('3')).toEqual({ count: 3, strong: false });
  });
});

describe('buildPrizeTierViews', () => {
  it('returns the eight lotto tiers, top tier first', () => {
    const views = buildPrizeTierViews([], []);
    expect(views.map((v) => v.tier)).toEqual([
      '6+strong', '6', '5+strong', '5', '4+strong', '4', '3+strong', '3',
    ]);
  });

  it('shows the last draw payout only when somebody won the tier', () => {
    const views = buildPrizeTierViews(
      [row('6+strong', 0, 0), row('6', 2, 125_000), row('5+strong', 15, 4_819)],
      [],
    );
    const byTier = Object.fromEntries(views.map((v) => [v.tier, v]));
    // Pais publishes 0 ₪ for an unwon tier; that is not a payout to show.
    expect(byTier['6+strong'].lastDraw).toBeNull();
    expect(byTier['6+strong'].winners).toBe(0);
    expect(byTier['6'].lastDraw).toBe(125_000);
    expect(byTier['6'].winners).toBe(2);
    expect(byTier['5+strong'].lastDraw).toBe(4_819);
  });

  it('leaves a tier with no stored row empty rather than zero', () => {
    const views = buildPrizeTierViews([row('6', 1, 100)], []);
    const five = views.find((v) => v.tier === '5');
    expect(five).toMatchObject({ lastDraw: null, winners: null, typical: null, sampleSize: 0 });
  });

  it('joins the medians and their sample size', () => {
    const views = buildPrizeTierViews(
      [row('6', 2, 125_000)],
      [stat('6', 52, 150_000), stat('5', 52, 900)],
    );
    const byTier = Object.fromEntries(views.map((v) => [v.tier, v]));
    expect(byTier['6']).toMatchObject({ lastDraw: 125_000, typical: 150_000, sampleSize: 52 });
    // A median with no stored payout for the latest draw still shows.
    expect(byTier['5']).toMatchObject({ lastDraw: null, typical: 900 });
  });

  it('ignores Double Lotto and EXTRA rows: this table is the lotto one', () => {
    const views = buildPrizeTierViews(
      [row('6', 2, 125_000), row('6', 4, 250_000, 'double'), row('6', 3, 60_000, 'extra')],
      [stat('6', 40, 999_999, 'double')],
    );
    const six = views.find((v) => v.tier === '6');
    expect(six).toMatchObject({ lastDraw: 125_000, typical: null });
  });

  it('treats a median with no winning draws as no typical value', () => {
    const views = buildPrizeTierViews([row('6', 1, 100)], [stat('6', 0, 0)]);
    expect(views.find((v) => v.tier === '6')?.typical).toBeNull();
  });

  it('withholds a typical value until there are enough draws behind it', () => {
    const views = buildPrizeTierViews([row('6', 1, 100)], [stat('6', 2, 90), stat('5', 3, 900)]);
    const byTier = Object.fromEntries(views.map((v) => [v.tier, v]));
    // Two draws is not a typical payout yet; three is the floor.
    expect(byTier['6'].typical).toBeNull();
    expect(byTier['6'].sampleSize).toBe(2);
    expect(byTier['5'].typical).toBe(900);
  });
});
