import { useSetStore } from './setStore';
import type { LottoSet } from '../../lib/types';

jest.mock('expo-crypto', () => ({
  randomUUID: () => 'test-uuid-' + Math.random().toString(36).slice(2),

  getRandomValues: <T extends ArrayBufferView | null>(array: T) => globalThis.crypto.getRandomValues(array as never) as T,}));

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: () => Promise.resolve({ data: { session: null } }) },
    from: () => ({
      insert: () => Promise.resolve({ error: null }),
    }),
  },
}));

const makeMockSet = (overrides?: Partial<LottoSet>): Omit<LottoSet, 'id' | 'createdAt'> => ({
  userId: 'user-123',
  numbers: [1, 7, 14, 21, 28, 35],
  strongNumber: 3,
  setSize: 6,
  isDoubleLotto: false,
  isPinned: false,
  source: 'manual',
  filterConfig: null,
  ...overrides,
});

const makeFullSet = (overrides?: Partial<LottoSet>): LottoSet => ({
  id: 'set-' + Math.random().toString(36).slice(2),
  userId: 'user-123',
  numbers: [1, 7, 14, 21, 28, 35],
  strongNumber: 3,
  setSize: 6,
  isDoubleLotto: false,
  isPinned: false,
  source: 'manual',
  filterConfig: null,
  createdAt: new Date().toISOString(),
  ...overrides,
});

beforeEach(() => {
  useSetStore.setState({ sets: [], pendingDeletes: [] });
});

describe('useSetStore', () => {
  it('starts with empty sets', () => {
    expect(useSetStore.getState().sets).toEqual([]);
  });

  it('addSet adds to array with generated id and createdAt', () => {
    useSetStore.getState().addSet(makeMockSet());
    const sets = useSetStore.getState().sets;
    expect(sets).toHaveLength(1);
    expect(sets[0].id).toBeDefined();
    expect(sets[0].createdAt).toBeDefined();
    expect(sets[0].numbers).toEqual([1, 7, 14, 21, 28, 35]);
    expect(sets[0].source).toBe('manual');
  });

  it('addSet preserves source as quick_pick', () => {
    useSetStore.getState().addSet(makeMockSet({ source: 'quick_pick' }));
    expect(useSetStore.getState().sets[0].source).toBe('quick_pick');
  });

  it('removeSet removes by id', () => {
    useSetStore.getState().addSet(makeMockSet());
    const id = useSetStore.getState().sets[0].id;
    useSetStore.getState().removeSet(id);
    expect(useSetStore.getState().sets).toHaveLength(0);
  });

  it('togglePin flips isPinned', () => {
    useSetStore.getState().addSet(makeMockSet());
    const id = useSetStore.getState().sets[0].id;
    expect(useSetStore.getState().sets[0].isPinned).toBe(false);
    useSetStore.getState().togglePin(id);
    expect(useSetStore.getState().sets[0].isPinned).toBe(true);
    useSetStore.getState().togglePin(id);
    expect(useSetStore.getState().sets[0].isPinned).toBe(false);
  });

  it('persists with key sets-storage', () => {
    const persistConfig = (useSetStore as any).persist;
    expect(persistConfig.getOptions().name).toBe('sets-storage');
  });

  it('mergeSets adds server sets not in local', () => {
    useSetStore.getState().addSet(makeMockSet());
    expect(useSetStore.getState().sets).toHaveLength(1);

    const serverSet1 = makeFullSet({ id: 'server-1' });
    const serverSet2 = makeFullSet({ id: 'server-2' });
    useSetStore.getState().mergeSets([serverSet1, serverSet2]);

    expect(useSetStore.getState().sets).toHaveLength(3);
    expect(useSetStore.getState().sets.map((s) => s.id)).toContain('server-1');
    expect(useSetStore.getState().sets.map((s) => s.id)).toContain('server-2');
  });

  it('mergeSets does not duplicate existing sets', () => {
    const existing = makeFullSet({ id: 'existing-1' });
    useSetStore.setState({ sets: [existing] });
    expect(useSetStore.getState().sets).toHaveLength(1);

    useSetStore.getState().mergeSets([makeFullSet({ id: 'existing-1' })]);

    expect(useSetStore.getState().sets).toHaveLength(1);
  });

  it('removeSet adds to pendingDeletes', () => {
    const set = makeFullSet({ id: 'delete-me' });
    useSetStore.setState({ sets: [set] });

    useSetStore.getState().removeSet('delete-me');

    expect(useSetStore.getState().sets).toHaveLength(0);
    expect(useSetStore.getState().pendingDeletes).toContain('delete-me');
  });

  it('clearPendingDelete removes from pendingDeletes', () => {
    useSetStore.setState({ pendingDeletes: ['del-1', 'del-2'] });

    useSetStore.getState().clearPendingDelete('del-1');

    expect(useSetStore.getState().pendingDeletes).toEqual(['del-2']);
  });
});
