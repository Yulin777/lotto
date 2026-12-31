import type { AppLanguage } from './i18n';

/**
 * Grouping and decimal conventions per language. Russian groups with a
 * non-breaking space and writes the amount before the currency, so a hardcoded
 * `en-US` format was wrong for it; Arabic dates use Latin digits elsewhere in the
 * app, so the amounts do too (#72 review).
 */
const AMOUNT_LOCALE: Record<AppLanguage, string> = {
  en: 'en-US',
  he: 'he-IL',
  ru: 'ru-RU',
  ar: 'ar-IL-u-nu-latn',
};

/** Only English puts the symbol in front; he, ru and ar write the amount first. */
function symbolFirst(language: AppLanguage): boolean {
  return language === 'en';
}

/** The word for "million" in the compact form, and whether the symbol goes in front. */
const MILLIONS: Record<AppLanguage, string> = {
  en: 'M',
  he: 'מיליון',
  ru: 'млн',
  ar: 'مليون',
};

function grouped(amount: number, language: AppLanguage): string {
  return Math.round(amount).toLocaleString(AMOUNT_LOCALE[language]);
}

/**
 * Compact jackpot amount for the top banner.
 * EN: 5,000,000 -> "₪5M"; 7,500,000 -> "₪7.5M". HE: "5 מיליון ₪".
 * RU: "5 млн ₪". AR: "5 مليون ₪". Under a million the amount is shown in full.
 */
export function formatJackpotCompact(amount: number, language: AppLanguage): string {
  if (!Number.isFinite(amount) || amount <= 0) return '';
  if (amount < 1_000_000) return formatJackpotFull(amount, language);

  const millions = Math.round((amount / 1_000_000) * 10) / 10;
  const n = Number.isInteger(millions) ? String(millions) : millions.toFixed(1);
  return symbolFirst(language) ? `₪${n}${MILLIONS[language]}` : `${n} ${MILLIONS[language]} ₪`;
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
 * Full jackpot amount with the language's own grouping, ₪ before the number in
 * English and after it in Hebrew, Russian and Arabic:
 * "₪5,000,000" / "5,000,000 ₪" / "5 000 000 ₪" / "5,000,000 ₪".
 */
export function formatJackpotFull(amount: number, language: AppLanguage): string {
  if (!Number.isFinite(amount) || amount <= 0) return '';
  const full = grouped(amount, language);
  return symbolFirst(language) ? '₪' + full : full + ' ₪';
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
