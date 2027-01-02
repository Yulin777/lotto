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
 * v0 -> v1 (#63): rebuild the persisted config field by field over the
 * defaults, so a config written before a filter field existed rehydrates with
 * that field's default, and a wrong-typed or unknown field does not survive
 * as trusted state (#365 review).
 */
export function migrateFilterState(persisted: unknown): Partial<FilterState> {
  const state = (persisted ?? {}) as Partial<FilterState>;
  const config: Partial<FilterConfig> =
    state.config && typeof state.config === 'object' && !Array.isArray(state.config)
      ? state.config
      : {};
  const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const bias = <K extends 'value' | 'intensity'>(v: unknown, key: K) => {
    if (!v || typeof v !== 'object') return null;
    const o = v as { enabled?: unknown } & Record<K, unknown>;
    return typeof o.enabled === 'boolean' && finite(o[key])
      ? ({ enabled: o.enabled, [key]: o[key] } as { enabled: boolean } & Record<K, number>)
      : null;
  };
  const ratio = (v: unknown) => (v === 'auto' || v === '3:3' || v === '4:2' ? v : null);
  const numbers = (v: unknown) => (Array.isArray(v) ? v.filter(finite) : []);
  const sumRange =
    config.sumRange &&
    typeof config.sumRange === 'object' &&
    typeof config.sumRange.enabled === 'boolean' &&
    finite(config.sumRange.min) &&
    finite(config.sumRange.max)
      ? { enabled: config.sumRange.enabled, min: config.sumRange.min, max: config.sumRange.max }
      : null;
  return {
    config: {
      ...DEFAULT_FILTER_CONFIG,
      frequencyBias: bias(config.frequencyBias, 'value'),
      overduePriority: bias(config.overduePriority, 'intensity'),
      pairSynergy: config.pairSynergy === true,
      oddEvenRatio: ratio(config.oddEvenRatio),
      highLowBalance: ratio(config.highLowBalance),
      sumRange,
      primeBias: config.primeBias === true,
      whitelist: numbers(config.whitelist),
      blacklist: numbers(config.blacklist),
      maxConsecutive: finite(config.maxConsecutive) ? config.maxConsecutive : null,
      avoidPastWinners: config.avoidPastWinners === true,
    },
  };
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
