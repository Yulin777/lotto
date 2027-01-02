jest.mock('../../lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'mock-uuid' }));

import { migrateSetState } from './setStore';
import { migrateFilterState } from './filterStore';
import { DEFAULT_FILTER_CONFIG } from './types';
import { migrateUIState } from '../ui/uiStore';

// #63: persisted Zustand state is versioned (v1) with a migrate that treats
// pre-versioning (v0) payloads as untrusted shape, not gospel.
describe('persisted store migrations (#63)', () => {
  it('set store keeps arrays and drops shape-drifted fields', () => {
    const sets = [{ id: 'a' }];
    expect(migrateSetState({ sets, pendingDeletes: ['b'] })).toEqual({
      sets,
      pendingDeletes: ['b'],
    });
    expect(migrateSetState({ sets: 'nope', pendingDeletes: 3 })).toEqual({
      sets: [],
      pendingDeletes: [],
    });
    expect(migrateSetState(null)).toEqual({ sets: [], pendingDeletes: [] });
  });

  it('filter store fills fields added after the payload was written', () => {
    const migrated = migrateFilterState({ config: { pairSynergy: true } });
    expect(migrated.config).toEqual({ ...DEFAULT_FILTER_CONFIG, pairSynergy: true });
    expect(migrateFilterState(undefined).config).toEqual(DEFAULT_FILTER_CONFIG);
    expect(migrateFilterState({ config: 'nope' }).config).toEqual(DEFAULT_FILTER_CONFIG);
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
      migrateUIState({ language: 'xx', colorScheme: 'neon', notificationPromptCount: 'many' }),
    ).toMatchObject({ language: 'he', colorScheme: 'system', notificationPromptCount: 0 });
  });
});
