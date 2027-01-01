import { bundledDraws } from './offlineDraws';

describe('bundledDraws (#159)', () => {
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
