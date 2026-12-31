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
export const SUPPORTED_LANGUAGES: AppLanguage[] = APP_LANGUAGES;

export function normalizeLanguage(lang: unknown): AppLanguage {
  return normalizeAppLanguage(lang);
}

/** Locale tag for Intl / toLocaleDateString based on the app language. */
export function getDateLocale(language: AppLanguage): string {
  switch (language) {
    case 'he':
      return 'he-IL';
    case 'ru':
      return 'ru-RU';
    case 'ar':
      return 'ar-IL';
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

/** Translate with an explicit language. Falls back to English for unknown keys. */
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
    return 'en';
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
    // Hebrew and Arabic are right-to-left; Russian is not.
    isRTL: language === 'he' || language === 'ar',
    dateLocale: getDateLocale(language),
  };
}
