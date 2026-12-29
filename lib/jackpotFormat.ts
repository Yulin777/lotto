import type { AppLanguage } from './i18n';

/**
 * Compact jackpot amount for the top banner.
 * EN: 5,000,000 -> "₪5M"; 7,500,000 -> "₪7.5M". HE: "5 מיליון ₪".
 * Amounts under a million are shown in full ("₪750,000").
 */
export function formatJackpotCompact(amount: number, language: AppLanguage): string {
  if (!Number.isFinite(amount) || amount <= 0) return '';
  if (amount < 1_000_000) {
    const full = amount.toLocaleString('en-US');
    return language === 'he' ? `${full} ₪` : `₪${full}`;
  }
  const millions = Math.round((amount / 1_000_000) * 10) / 10;
  const n = Number.isInteger(millions) ? String(millions) : millions.toFixed(1);
  return language === 'he' ? `${n} מיליון ₪` : `₪${n}M`;
}

export interface BannerJackpot {
  jackpot: number;
  doubleJackpot: number | null;
}

/**
 * Banner text with the upcoming jackpot in front of the countdown, e.g.
 * EN "₪5M · Double up to ₪10M · Sales close in 11h 20m"
 * HE "5 מיליון ₪ · דאבל עד 10 מיליון ₪ · המכירה נסגרת בעוד 11 שע׳ 20 דק׳".
 * `includeDouble` is false on narrow screens so the bar stays one line.
 */
export function composeBannerText(
  countdownText: string,
  jackpot: BannerJackpot | null,
  language: AppLanguage,
  includeDouble: boolean,
): string {
  if (!jackpot) return countdownText;
  const parts = [formatJackpotCompact(jackpot.jackpot, language)];
  if (includeDouble && jackpot.doubleJackpot) {
    const dbl = formatJackpotCompact(jackpot.doubleJackpot, language);
    parts.push(language === 'he' ? `דאבל עד ${dbl}` : `Double up to ${dbl}`);
  }
  if (countdownText) parts.push(countdownText);
  return parts.join(' · ');
}

/** Below this width the Double Lotto amount is dropped from the banner. */
export const BANNER_DOUBLE_MIN_WIDTH = 600;

/**
 * Whether a stored jackpot is for a draw that has already happened: its draw
 * number is not after the latest stored results.
 */
export function isJackpotStale(jackpotDrawNumber: number | null, latestDrawNumber: number | null): boolean {
  if (jackpotDrawNumber == null) return true;
  if (latestDrawNumber == null) return false;
  return jackpotDrawNumber <= latestDrawNumber;
}
