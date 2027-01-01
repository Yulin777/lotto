import { ar } from '@/locales/ar';
import { en } from '@/locales/en';
import { he } from '@/locales/he';
import { ru } from '@/locales/ru';
import {
  translate,
  translateIn,
  useTranslation,
  isRTL,
  getDateLocale,
  normalizeLanguage,
} from '@/lib/i18n';
import { useUIStore } from '@/features/ui/uiStore';
import { renderHook, act } from '@testing-library/react-native';

const placeholders = (s: string) =>
  Array.from(s.matchAll(/\{\{\s*(\w+)\s*\}\}/g))
    .map((m) => m[1])
    .sort();

beforeEach(() => {
  useUIStore.setState({ language: 'en' });
});

describe('the language behaviours this app adds (#72 review)', () => {
  it('reads right to left in Hebrew and Arabic only', () => {
    expect(isRTL('he')).toBe(true);
    expect(isRTL('ar')).toBe(true);
    expect(isRTL('en')).toBe(false);
    expect(isRTL('ru')).toBe(false);
  });

  it('formats dates with the language locale, and Arabic with Latin digits', () => {
    expect(getDateLocale('ru')).toBe('ru-RU');
    // Plain ar-IL renders ٣١/١٢ while the rest of the screen shows 31/12.
    expect(getDateLocale('ar')).toBe('ar-IL-u-nu-latn');
    expect(new Date('2026-12-31T12:00:00Z').toLocaleDateString(getDateLocale('ar'))).toMatch(/31/);
  });

  it('falls back to Hebrew for a language it does not know', () => {
    expect(normalizeLanguage('xx')).toBe('he');
    expect(normalizeLanguage(undefined)).toBe('he');
    expect(normalizeLanguage('ru')).toBe('ru');
  });

  it('translates in an explicit language, not only the current one', () => {
    useUIStore.setState({ language: 'en' });
    expect(translateIn('ru', 'tabs.results')).not.toBe(translateIn('en', 'tabs.results'));
    expect(translateIn('ar', 'tabs.results')).not.toBe(translateIn('en', 'tabs.results'));
  });
});

describe('every shipped language (#72)', () => {
  const enKeys = Object.keys(en).sort();
  const dictionaries: { name: string; dict: Record<string, string> }[] = [
    { name: 'Hebrew', dict: he },
    { name: 'Russian', dict: ru },
    { name: 'Arabic', dict: ar },
  ];

  it.each(dictionaries)('$name has every key and no extras', ({ dict }) => {
    expect(Object.keys(dict).sort()).toEqual(enKeys);
  });

  it.each(dictionaries)('$name has a non-empty string for every key', ({ dict }) => {
    for (const key of enKeys) {
      expect(typeof dict[key]).toBe('string');
      expect(dict[key].trim().length).toBeGreaterThan(0);
    }
  });

  it.each(dictionaries)('$name uses the same placeholders as English', ({ dict }) => {
    for (const key of enKeys) {
      expect(placeholders(dict[key] ?? '')).toEqual(
        placeholders((en as Record<string, string>)[key]),
      );
    }
  });
});

describe('locales', () => {
  const enKeys = Object.keys(en).sort();

  it('has every English key in Hebrew and no extras', () => {
    expect(Object.keys(he).sort()).toEqual(enKeys);
  });

  it('has a non-empty Hebrew translation for every key', () => {
    for (const key of enKeys) {
      const value = (he as Record<string, string>)[key];
      expect(typeof value).toBe('string');
      expect(value.trim().length).toBeGreaterThan(0);
    }
  });

  it('has a non-empty English string for every key', () => {
    for (const key of enKeys) {
      expect((en as Record<string, string>)[key].trim().length).toBeGreaterThan(0);
    }
  });

  it('uses the same placeholder variables in English and Hebrew', () => {
    for (const key of enKeys) {
      const enValue = (en as Record<string, string>)[key];
      const heValue = (he as Record<string, string>)[key];
      expect({ key, vars: placeholders(heValue) }).toEqual({ key, vars: placeholders(enValue) });
    }
  });

  it('actually contains Hebrew text for most Hebrew strings', () => {
    const withHebrew = enKeys.filter((k) => /[\u0590-\u05FF]/.test((he as Record<string, string>)[k]));
    expect(withHebrew.length / enKeys.length).toBeGreaterThan(0.9);
  });
});

describe('translate', () => {
  it('defaults to English', () => {
    expect(translate('tabs.mySets')).toBe('My Sets');
  });

  it('interpolates placeholders in English', () => {
    expect(translateIn('en', 'build.coversCombinations', { count: 28 })).toBe('Covers 28 combinations');
    expect(translateIn('en', 'build.setsSaved', { count: 3, limit: 10 })).toBe('3/10 sets saved');
  });

  it('interpolates placeholders in Hebrew', () => {
    expect(translateIn('he', 'build.coversCombinations', { count: 28 })).toBe('מכסה 28 צירופים');
    expect(translateIn('he', 'build.setsSaved', { count: 3, limit: 10 })).toBe('3/10 סטים נשמרו');
  });

  it('leaves unknown placeholders untouched', () => {
    expect(translateIn('en', 'profile.version', {})).toBe('Version {{version}}');
  });

  it('reads the current language from the UI store', () => {
    useUIStore.getState().setLanguage('he');
    expect(translate('tabs.mySets')).toBe('הסטים שלי');
    expect(translate('common.guruPick')).toBe('בחירת מומחה');
  });
});

describe('useUIStore language', () => {
  it('defaults to en', () => {
    expect(useUIStore.getState().language).toBe('en');
  });

  it('setLanguage updates the language', () => {
    useUIStore.getState().setLanguage('he');
    expect(useUIStore.getState().language).toBe('he');
  });

  it('persists under the ui-storage key', () => {
    expect((useUIStore as any).persist.getOptions().name).toBe('ui-storage');
  });
});

describe('useTranslation', () => {
  it('returns English and isRTL=false by default', async () => {
    const { result } = await renderHook(() => useTranslation());
    expect(result.current.language).toBe('en');
    expect(result.current.isRTL).toBe(false);
    expect(result.current.t('tabs.results')).toBe('Results');
  });

  it('updates t() and isRTL when switching to Hebrew via the store', async () => {
    const { result } = await renderHook(() => useTranslation());
    await act(() => {
      useUIStore.getState().setLanguage('he');
    });
    expect(result.current.language).toBe('he');
    expect(result.current.isRTL).toBe(true);
    expect(result.current.t('tabs.results')).toBe('תוצאות');
    expect(result.current.t('build.strongNumber')).toBe('המספר החזק');
    expect(result.current.dateLocale).toBe('he-IL');
  });

  it('switches back to English', async () => {
    useUIStore.setState({ language: 'he' });
    const { result } = await renderHook(() => useTranslation());
    await act(() => {
      result.current.setLanguage('en');
    });
    expect(result.current.isRTL).toBe(false);
    expect(result.current.t('tabs.profile')).toBe('Profile');
  });
});
