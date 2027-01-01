import { bundledDraws } from './offlineDraws';

describe('bundledDraws (#159)', () => {
  it('keeps only the 6-of-37 era, so offline and online see the same draws', () => {
    // fetchAllDraws filters max_number = 37; the archive also holds 45- and 49-ball
    // draws, and mixing them would shift every filter and could produce numbers above 37.
    const draws = bundledDraws();
    for (const draw of draws) {
      expect(Math.max(...draw.numbers)).toBeLessThanOrEqual(37);
    }
    // The fixture holds 2,536 such draws; anything less means the filter dropped rows.
    expect(draws.length).toBe(2536);
  });

  it('returns the archived draws in the app shape', () => {
    const draws = bundledDraws();
    expect(draws.length).toBeGreaterThan(1000);
    const latest = draws[0];
    expect(latest.drawNumber).toBeGreaterThan(3900);
    expect(latest.numbers).toHaveLength(6);
    expect(latest.strongNumber).toBeGreaterThanOrEqual(1);
    expect(latest.strongNumber).toBeLessThanOrEqual(7);
    expect(latest.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('hands back the same array each time, so the map runs once', () => {
    expect(bundledDraws()).toBe(bundledDraws());
  });

  it('is usable by the Expert Pick filters, which only need numbers and dates', () => {
    for (const draw of bundledDraws().slice(0, 20)) {
      expect(draw.numbers.every((n) => n >= 1 && n <= 37)).toBe(true);
      expect(Number.isNaN(new Date(draw.date).getTime())).toBe(false);
    }
  });
});
