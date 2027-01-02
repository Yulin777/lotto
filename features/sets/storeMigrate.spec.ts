import AsyncStorage from '@react-native-async-storage/async-storage';
import { migrateSetState, useSetStore } from './setStore';
import { migrateFilterState, useFilterStore } from './filterStore';
import { DEFAULT_FILTER_CONFIG } from './types';
import { migrateUIState, useUIStore } from '../ui/uiStore';

jest.mock('../../lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'mock-uuid' }));

// #63: persisted Zustand state is versioned (v1) with a migrate that treats
// pre-versioning (v0) payloads as untrusted shape, not gospel.
describe('persisted store migrations (#63)', () => {
  const savedSet = {
    id: 'a',
    userId: 'u1',
    numbers: [1, 2, 3, 4, 5, 6],
    strongNumber: 3,
    setSize: 6,
    isDoubleLotto: false,
    isPinned: false,
    source: 'manual',
    filterConfig: null,
    createdAt: '2026-12-29T00:00:00.000Z',
  };

  it('set store keeps valid sets and drops shape-drifted fields and elements', () => {
    expect(migrateSetState({ sets: [savedSet], pendingDeletes: ['b'] })).toEqual({
      sets: [savedSet],
      pendingDeletes: ['b'],
    });
    expect(
      migrateSetState({
        sets: [{ id: 1, numbers: 'x' }, { id: 'b', numbers: [1, 'x'], strongNumber: 2 }, null],
        pendingDeletes: ['ok', 42],
      }),
    ).toEqual({ sets: [], pendingDeletes: ['ok'] });
    expect(migrateSetState({ sets: 'nope', pendingDeletes: 3 })).toEqual({
      sets: [],
      pendingDeletes: [],
    });
    expect(migrateSetState(null)).toEqual({ sets: [], pendingDeletes: [] });
  });

  it('filter store fills missing fields and drops wrong-typed or unknown ones', () => {
    const migrated = migrateFilterState({ config: { pairSynergy: true } });
    expect(migrated.config).toEqual({ ...DEFAULT_FILTER_CONFIG, pairSynergy: true });
    expect(migrateFilterState(undefined).config).toEqual(DEFAULT_FILTER_CONFIG);
    expect(migrateFilterState({ config: 'nope' }).config).toEqual(DEFAULT_FILTER_CONFIG);
    expect(
      migrateFilterState({
        config: {
          pairSynergy: 'yes',
          whitelist: 'all',
          blacklist: [3, 'x', 9],
          oddEvenRatio: 'bogus',
          frequencyBias: { enabled: true, value: 'high' },
          sumRange: { enabled: true, min: 10, max: 200 },
          unknownField: true,
        },
      }).config,
    ).toEqual({
      ...DEFAULT_FILTER_CONFIG,
      blacklist: [3, 9],
      sumRange: { enabled: true, min: 10, max: 200 },
    });
  });

  it('ui store preserves a valid saved choice and defaults the rest', () => {
    expect(migrateUIState({ language: 'en', colorScheme: 'dark' })).toMatchObject({
      language: 'en',
      colorScheme: 'dark',
      hasSeenQuickPickPrompt: false,
      lastResultsDropDrawNumber: null,
      notificationPromptCount: 0,
    });
    expect(
      migrateUIState({
        language: 'xx',
        colorScheme: 'neon',
        notificationPromptCount: 'many',
        lastResultsDropDrawNumber: -4,
      }),
    ).toMatchObject({
      language: 'he',
      colorScheme: 'system',
      notificationPromptCount: 0,
      lastResultsDropDrawNumber: null,
    });
  });

  // The wiring, not just the pure functions (#365 review): a v0 payload seeded
  // the way a previous version wrote it must come back migrated on rehydrate,
  // which fails if version/migrate are dropped from the persist options.
  it('rehydrates v0 payloads through the migrate wiring', async () => {
    await AsyncStorage.setItem(
      'sets-storage',
      JSON.stringify({
        state: { sets: [savedSet, { id: 1 }], pendingDeletes: ['gone', 42] },
        version: 0,
      }),
    );
    await useSetStore.persist.rehydrate();
    expect(useSetStore.getState().sets).toEqual([savedSet]);
    expect(useSetStore.getState().pendingDeletes).toEqual(['gone']);

    await AsyncStorage.setItem(
      'filter-storage',
      JSON.stringify({ state: { config: { pairSynergy: true, whitelist: 'all' } }, version: 0 }),
    );
    await useFilterStore.persist.rehydrate();
    expect(useFilterStore.getState().config).toEqual({
      ...DEFAULT_FILTER_CONFIG,
      pairSynergy: true,
    });

    await AsyncStorage.setItem(
      'ui-storage',
      JSON.stringify({ state: { language: 'ru', colorScheme: 'neon' }, version: 0 }),
    );
    await useUIStore.persist.rehydrate();
    expect(useUIStore.getState().language).toBe('ru');
    expect(useUIStore.getState().colorScheme).toBe('system');
  });
});
