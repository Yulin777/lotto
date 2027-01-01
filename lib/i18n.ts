import { useCallback } from 'react';
import { APP_LANGUAGES, normalizeAppLanguage, useUIStore, type AppLanguage } from '@/features/ui/uiStore';
import { ar } from '@/locales/ar';
import { en, type TranslationKey } from '@/locales/en';
import { he } from '@/locales/he';
import { ru } from '@/locales/ru';

export type { AppLanguage } from '@/features/ui/uiStore';
export type { TranslationKey } from '@/locales/en';
export type TranslationParams = Record<string, string | number>;

const dictionaries: Record<AppLanguage, Record<TranslationKey, string>> = { en, he, ru, ar };

// Hebrew first: it is the default for a new install (#72).
export const SUPPORTED_LANGUAGES: readonly AppLanguage[] = APP_LANGUAGES;

export function normalizeLanguage(lang: unknown): AppLanguage {
  return normalizeAppLanguage(lang);
}

/** Hebrew and Arabic read right to left; English and Russian do not. */
export function isRTL(language: AppLanguage): boolean {
  return language === 'he' || language === 'ar';
}

/** Locale tag for Intl / toLocaleDateString based on the app language. */
export function getDateLocale(language: AppLanguage): string {
  switch (language) {
    case 'he':
      return 'he-IL';
    case 'ru':
      return 'ru-RU';
    case 'ar':
      // Latin digits: every other number in the app is written 0-9 and the Arabic
      // dictionary uses Western digits too, so plain `ar-IL` would render ٣١/١٢ while
      // the rest of the screen shows 31/12 (#72 review).
      return 'ar-IL-u-nu-latn';
    default:
      return 'en-GB';
  }
}

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name: string) =>
    params[name] === undefined || params[name] === null ? match : String(params[name]),
  );
}

/**
 * Translate with an explicit language. An unknown *key* falls back to English; an
 * unknown *language* falls back to Hebrew, like the store's default (#72 review).
 */
export function translateIn(
  language: AppLanguage,
  key: TranslationKey,
  params?: TranslationParams,
): string {
  const dict = dictionaries[normalizeLanguage(language)] ?? en;
  const template = dict[key] ?? en[key] ?? String(key);
  return interpolate(template, params);
}

function readStoredLanguage(): AppLanguage {
  try {
    return normalizeLanguage(useUIStore.getState?.()?.language);
  } catch {
    // One policy for an unknown language everywhere: `normalizeLanguage` maps anything
    // it does not recognise to Hebrew, and the store could not be read at all is the
    // same case (#72 review).
    return 'he';
  }
}

/** Non-hook translator that reads the current language from the UI store. */
export function translate(key: TranslationKey, params?: TranslationParams): string {
  return translateIn(readStoredLanguage(), key, params);
}

/** Current app language outside React components. */
export function getCurrentLanguage(): AppLanguage {
  return readStoredLanguage();
}

export type TranslateFn = (key: TranslationKey, params?: TranslationParams) => string;

export interface UseTranslationResult {
  t: TranslateFn;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  isRTL: boolean;
  dateLocale: string;
}

export function useTranslation(): UseTranslationResult {
  const stored = useUIStore((s) => s.language);
  const setLanguage = useUIStore((s) => s.setLanguage);
  const language = normalizeLanguage(stored);

  const t = useCallback<TranslateFn>(
    (key, params) => translateIn(language, key, params),
    [language],
  );

  return {
    t,
    language,
    setLanguage,
    isRTL: isRTL(language),
    dateLocale: getDateLocale(language),
  };
}
