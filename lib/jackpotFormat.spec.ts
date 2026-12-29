import { formatJackpotCompact, composeBannerText, isJackpotStale } from './jackpotFormat';

describe('formatJackpotCompact', () => {
  it('formats millions compactly in English and Hebrew', () => {
    expect(formatJackpotCompact(5_000_000, 'en')).toBe('₪5M');
    expect(formatJackpotCompact(5_000_000, 'he')).toBe('5 מיליון ₪');
    expect(formatJackpotCompact(7_500_000, 'en')).toBe('₪7.5M');
    expect(formatJackpotCompact(40_000_000, 'he')).toBe('40 מיליון ₪');
  });

  it('shows amounts under a million in full', () => {
    expect(formatJackpotCompact(750_000, 'en')).toBe('₪750,000');
  });
});

describe('composeBannerText', () => {
  const j = { jackpot: 5_000_000, doubleJackpot: 10_000_000 };
  it('puts the jackpot before the countdown', () => {
    expect(composeBannerText('Sales close in 11h 20m', j, 'en', false)).toBe('₪5M · Sales close in 11h 20m');
    expect(composeBannerText('המכירה נסגרת בעוד 11 שע׳ 20 דק׳', j, 'he', false))
      .toBe('5 מיליון ₪ · המכירה נסגרת בעוד 11 שע׳ 20 דק׳');
  });

  it('includes Double Lotto when asked', () => {
    expect(composeBannerText('Sales close in 11h 20m', j, 'en', true))
      .toBe('₪5M · Double up to ₪10M · Sales close in 11h 20m');
    expect(composeBannerText('המכירה נסגרת בעוד 11 שע׳ 20 דק׳', j, 'he', true))
      .toBe('5 מיליון ₪ · דאבל עד 10 מיליון ₪ · המכירה נסגרת בעוד 11 שע׳ 20 דק׳');
  });

  it('skips Double Lotto when Pais did not publish it', () => {
    expect(composeBannerText('Sales close in 2h 0m', { jackpot: 6_000_000, doubleJackpot: null }, 'en', true))
      .toBe('₪6M · Sales close in 2h 0m');
  });

  it('returns the countdown unchanged without a jackpot', () => {
    expect(composeBannerText('Sales close in 11h 20m', null, 'en', true)).toBe('Sales close in 11h 20m');
  });
});

describe('isJackpotStale', () => {
  it('is fresh when the jackpot is for a draw after the latest results', () => {
    expect(isJackpotStale(3999, 3998)).toBe(false);
  });
  it('is stale when that draw already has results', () => {
    expect(isJackpotStale(3999, 3999)).toBe(true);
    expect(isJackpotStale(3998, 3999)).toBe(true);
  });
  it('is stale without a draw number, fresh when results are unknown', () => {
    expect(isJackpotStale(null, 3998)).toBe(true);
    expect(isJackpotStale(3999, null)).toBe(false);
  });
});
