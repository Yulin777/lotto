import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance, Platform } from 'react-native';
import { colorScheme as nwColorScheme } from 'nativewind';

export type ColorScheme = 'light' | 'dark' | 'system';
export type AppLanguage = 'en' | 'he';

function applyColorScheme(scheme: ColorScheme) {
  try {
    nwColorScheme.set(scheme);
  } catch (e) {
    console.warn('[uiStore] nwColorScheme.set failed:', e);
  }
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

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      colorScheme: 'system',
      language: 'en',
      setLanguage: (lang) => set({ language: lang === 'he' ? 'he' : 'en' }),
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
