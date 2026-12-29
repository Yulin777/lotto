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
 * EN "₪5M · Sales close in 11h 20m"
 * HE "5 מיליון ₪ · המכירה נסגרת בעוד 11 שע׳ 20 דק׳".
 * The Double Lotto amount lives on the Home prize card, not in the banner.
 */
export function composeBannerText(
  countdownText: string,
  jackpot: BannerJackpot | null,
  language: AppLanguage,
): string {
  if (!jackpot) return countdownText;
  const parts = [formatJackpotCompact(jackpot.jackpot, language)];
  if (countdownText) parts.push(countdownText);
  return parts.join(' · ');
}

/**
 * Full jackpot amount with thousands separators, ₪ before the number in
 * English and after it in Hebrew: "₪5,000,000" / "5,000,000 ₪".
 */
export function formatJackpotFull(amount: number, language: AppLanguage): string {
  if (!Number.isFinite(amount) || amount <= 0) return '';
  const full = Math.round(amount).toLocaleString('en-US');
  return language === 'he' ? full + ' ₪' : '₪' + full;
}

export interface UpcomingJackpot {
  jackpot: number;
  doubleJackpot: number | null;
  drawNumber: number;
}

/**
 * The upcoming jackpot to show, or null when it is missing or stale (its draw
 * already has stored results). Shared by the top banner and the Home prize card.
 */
export function selectUpcomingJackpot(
  row: { jackpot: number | null; doubleJackpot: number | null; drawNumber: number | null },
  latestDrawNumber: number | null,
): UpcomingJackpot | null {
  if (row.jackpot == null || row.jackpot <= 0) return null;
  if (isJackpotStale(row.drawNumber, latestDrawNumber)) return null;
  return {
    jackpot: row.jackpot,
    doubleJackpot: row.doubleJackpot,
    drawNumber: row.drawNumber as number,
  };
}

/**
 * Whether a stored jackpot is for a draw that has already happened: its draw
 * number is not after the latest stored results.
 */
export function isJackpotStale(jackpotDrawNumber: number | null, latestDrawNumber: number | null): boolean {
  if (jackpotDrawNumber == null) return true;
  if (latestDrawNumber == null) return false;
  return jackpotDrawNumber <= latestDrawNumber;
}
