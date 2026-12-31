import {
  formatJackpotCompact,
  formatJackpotFull,
  composeBannerText,
  isJackpotStale,
  selectUpcomingJackpot,
} from './jackpotFormat';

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

  it('uses the million word of Russian and Arabic, amount first (#72 review)', () => {
    // Russian groups with a non-breaking space and never puts the symbol in front.
    expect(formatJackpotCompact(5_000_000, 'ru')).toBe('5 млн ₪');
    expect(formatJackpotCompact(5_000_000, 'ar')).toBe('5 مليون ₪');
    expect(formatJackpotCompact(750_000, 'ru')).toBe(`750\u00A0000 ₪`);
  });
});

describe('formatJackpotFull', () => {
  it('shows the full amount with thousands separators', () => {
    expect(formatJackpotFull(5_000_000, 'en')).toBe('₪5,000,000');
    expect(formatJackpotFull(10_000_000, 'en')).toBe('₪10,000,000');
    expect(formatJackpotFull(750_000, 'en')).toBe('₪750,000');
  });

  it('puts ₪ after the amount in Hebrew, Russian and Arabic (#72 review)', () => {
    expect(formatJackpotFull(5_000_000, 'ru')).toBe(`5\u00A0000\u00A0000 ₪`);
    expect(formatJackpotFull(5_000_000, 'ar')).toBe('5,000,000 ₪');
    expect(formatJackpotFull(5_000_000, 'he')).toBe('5,000,000 ₪');
    expect(formatJackpotFull(10_000_000, 'he')).toBe('10,000,000 ₪');
  });

  it('returns an empty string for missing or invalid amounts', () => {
    expect(formatJackpotFull(0, 'en')).toBe('');
    expect(formatJackpotFull(Number.NaN, 'he')).toBe('');
  });
});

describe('composeBannerText', () => {
  const j = { jackpot: 5_000_000, doubleJackpot: 10_000_000 };

  it('puts the short jackpot before the countdown', () => {
    expect(composeBannerText('Sales close in 11h 20m', j, 'en')).toBe('₪5M · Sales close in 11h 20m');
    expect(composeBannerText('המכירה נסגרת בעוד 11 שע׳ 20 דק׳', j, 'he'))
      .toBe('5 מיליון ₪ · המכירה נסגרת בעוד 11 שע׳ 20 דק׳');
  });

  it('never includes the Double Lotto amount', () => {
    expect(composeBannerText('Sales close in 11h 20m', j, 'en')).not.toContain('Double');
    expect(composeBannerText('המכירה נסגרת בעוד 11 שע׳ 20 דק׳', j, 'he')).not.toContain('דאבל');
  });

  it('returns the countdown unchanged without a jackpot', () => {
    expect(composeBannerText('Sales close in 11h 20m', null, 'en')).toBe('Sales close in 11h 20m');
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

describe('selectUpcomingJackpot', () => {
  const row = { jackpot: 5_000_000, doubleJackpot: 10_000_000, drawNumber: 3999 };

  it('returns the upcoming jackpot when it is for a future draw', () => {
    expect(selectUpcomingJackpot(row, 3998)).toEqual(row);
  });

  it('returns null when the jackpot is missing', () => {
    expect(selectUpcomingJackpot({ ...row, jackpot: null }, 3998)).toBeNull();
  });

  it('returns null when the jackpot is stale', () => {
    expect(selectUpcomingJackpot(row, 3999)).toBeNull();
    expect(selectUpcomingJackpot({ ...row, drawNumber: null }, 3998)).toBeNull();
  });
});
