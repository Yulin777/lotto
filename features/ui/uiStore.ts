import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colorScheme as nwColorScheme } from 'nativewind';

export type ColorScheme = 'light' | 'dark' | 'system';

interface UIState {
  colorScheme: ColorScheme;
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
        try {
          if (scheme === 'system') {
            nwColorScheme.set('system');
          } else {
            nwColorScheme.set(scheme);
          }
        } catch (e) {
          console.warn('[uiStore] setColorScheme failed:', e);
        }
        set({ colorScheme: scheme });
      },
    }),
    {
      name: 'ui-storage',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        if (state?.colorScheme && state.colorScheme !== 'system') {
          try {
            nwColorScheme.set(state.colorScheme as 'light' | 'dark');
          } catch (e) {
            console.warn('[uiStore] rehydration setColorScheme failed:', e);
          }
        }
      },
    }
  )
);
