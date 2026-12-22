import { useCallback } from 'react';
import { useUIStore, type AppLanguage } from '@/features/ui/uiStore';
import { en, type TranslationKey } from '@/locales/en';
import { he } from '@/locales/he';

export type { AppLanguage } from '@/features/ui/uiStore';
export type { TranslationKey } from '@/locales/en';
export type TranslationParams = Record<string, string | number>;

const dictionaries: Record<AppLanguage, Record<TranslationKey, string>> = { en, he };

export const SUPPORTED_LANGUAGES: AppLanguage[] = ['en', 'he'];

export function normalizeLanguage(lang: unknown): AppLanguage {
  return lang === 'he' ? 'he' : 'en';
}

/** Locale tag for Intl / toLocaleDateString based on the app language. */
export function getDateLocale(language: AppLanguage): string {
  return language === 'he' ? 'he-IL' : 'en-GB';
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
    isRTL: language === 'he',
    dateLocale: getDateLocale(language),
  };
}
