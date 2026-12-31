import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance, Platform } from 'react-native';

export type ColorScheme = 'light' | 'dark' | 'system';
export type AppLanguage = 'en' | 'he' | 'ru' | 'ar';

function applyColorScheme(scheme: ColorScheme) {
  if (Platform.OS !== 'web' && typeof Appearance?.setColorScheme === 'function') {
    try {
      Appearance.setColorScheme(scheme === 'system' ? 'unspecified' : scheme);
    } catch {
      // Some platforms/test environments do not support Appearance.setColorScheme
    }
  }
}

interface UIState {
  colorScheme: ColorScheme;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  setColorScheme: (scheme: ColorScheme) => void;
  hasSeenQuickPickPrompt: boolean;
  dismissQuickPickPrompt: () => void;
  hasSeenGuruNudge: boolean;
  dismissGuruNudge: () => void;
  lastResultsDropDrawNumber: number | null;
  setLastResultsDropDrawNumber: (drawNumber: number) => void;
  notificationPromptCount: number;
  incrementNotificationPromptCount: () => void;
  notificationsEnabled: boolean;
  setNotificationsEnabled: (enabled: boolean) => void;
}

/** The four languages the app ships; anything else falls back to Hebrew (#72). */
export const APP_LANGUAGES: readonly AppLanguage[] = ['he', 'en', 'ru', 'ar'] as const;

export function normalizeAppLanguage(lang: unknown): AppLanguage {
  return APP_LANGUAGES.includes(lang as AppLanguage) ? (lang as AppLanguage) : 'he';
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      colorScheme: 'system',
      // Hebrew is the app's first language: a new install starts in it, and a
      // saved choice still wins because this value is persisted (#72).
      language: 'he',
      setLanguage: (lang) => set({ language: normalizeAppLanguage(lang) }),
      hasSeenQuickPickPrompt: false,
      dismissQuickPickPrompt: () => set({ hasSeenQuickPickPrompt: true }),
      hasSeenGuruNudge: false,
      dismissGuruNudge: () => set({ hasSeenGuruNudge: true }),
      lastResultsDropDrawNumber: null,
      setLastResultsDropDrawNumber: (drawNumber) =>
        set({ lastResultsDropDrawNumber: drawNumber }),
      notificationPromptCount: 0,
      incrementNotificationPromptCount: () =>
        set((state) => ({ notificationPromptCount: state.notificationPromptCount + 1 })),
      notificationsEnabled: false,
      setNotificationsEnabled: (enabled) => set({ notificationsEnabled: enabled }),
      setColorScheme: (scheme) => {
        applyColorScheme(scheme);
        set({ colorScheme: scheme });
      },
    }),
    {
      name: 'ui-storage',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        if (state?.colorScheme) {
          applyColorScheme(state.colorScheme);
        }
      },
    }
  )
);
