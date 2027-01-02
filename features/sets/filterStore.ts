import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FilterConfig } from './types';
import { DEFAULT_FILTER_CONFIG } from './types';

interface FilterState {
  config: FilterConfig;
  setFrequencyBias: (value: { enabled: boolean; value: number } | null) => void;
  setOverduePriority: (value: { enabled: boolean; intensity: number } | null) => void;
  setPairSynergy: (enabled: boolean) => void;
  setOddEvenRatio: (value: 'auto' | '3:3' | '4:2' | null) => void;
  setHighLowBalance: (value: 'auto' | '3:3' | '4:2' | null) => void;
  setSumRange: (value: { enabled: boolean; min: number; max: number } | null) => void;
  setPrimeBias: (enabled: boolean) => void;
  setWhitelist: (numbers: number[]) => void;
  setBlacklist: (numbers: number[]) => void;
  setMaxConsecutive: (value: number | null) => void;
  setAvoidPastWinners: (enabled: boolean) => void;
  resetFilters: () => void;
}

/**
 * v0 -> v1 (#63): merge the persisted config over the defaults, so a config
 * written before a filter field existed rehydrates with that field's default
 * instead of `undefined`.
 */
export function migrateFilterState(persisted: unknown): Partial<FilterState> {
  const state = (persisted ?? {}) as Partial<FilterState>;
  const config =
    state.config && typeof state.config === 'object' ? state.config : ({} as FilterConfig);
  return { config: { ...DEFAULT_FILTER_CONFIG, ...config } };
}

export const useFilterStore = create<FilterState>()(
  persist(
    (set) => ({
      config: DEFAULT_FILTER_CONFIG,
      setFrequencyBias: (value) =>
        set((s) => ({ config: { ...s.config, frequencyBias: value } })),
      setOverduePriority: (value) =>
        set((s) => ({ config: { ...s.config, overduePriority: value } })),
      setPairSynergy: (enabled) =>
        set((s) => ({ config: { ...s.config, pairSynergy: enabled } })),
      setOddEvenRatio: (value) =>
        set((s) => ({ config: { ...s.config, oddEvenRatio: value } })),
      setHighLowBalance: (value) =>
        set((s) => ({ config: { ...s.config, highLowBalance: value } })),
      setSumRange: (value) =>
        set((s) => ({ config: { ...s.config, sumRange: value } })),
      setPrimeBias: (enabled) =>
        set((s) => ({ config: { ...s.config, primeBias: enabled } })),
      setWhitelist: (numbers) =>
        set((s) => ({ config: { ...s.config, whitelist: numbers } })),
      setBlacklist: (numbers) =>
        set((s) => ({ config: { ...s.config, blacklist: numbers } })),
      setMaxConsecutive: (value) =>
        set((s) => ({ config: { ...s.config, maxConsecutive: value } })),
      setAvoidPastWinners: (enabled) =>
        set((s) => ({ config: { ...s.config, avoidPastWinners: enabled } })),
      resetFilters: () =>
        set({ config: DEFAULT_FILTER_CONFIG }),
    }),
    {
      name: 'filter-storage',
      version: 1,
      migrate: (persisted) => migrateFilterState(persisted) as FilterState,
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
