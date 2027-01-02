import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useSyncSets } from './useSyncSets';
import { useSetStore } from './setStore';
import { supabase } from '../../lib/supabase';
import type { LottoSet } from '../../lib/types';

let mockUuidCounter = 0;
jest.mock('expo-crypto', () => ({
  randomUUID: () => 'fresh-uuid-' + ++mockUuidCounter,

  getRandomValues: <T extends ArrayBufferView | null>(array: T) => globalThis.crypto.getRandomValues(array as never) as T,}));

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(),
    },
    from: jest.fn(),
  },
}));

type Row = Record<string, any>;
let db: Row[] = [];
let authListener: ((event: string, session: any) => void) | null = null;

const mockAuth = supabase.auth as unknown as { getSession: jest.Mock; onAuthStateChange: jest.Mock };
const mockFrom = supabase.from as unknown as jest.Mock;

function signIn(id: string, isAnonymous: boolean) {
  mockAuth.getSession.mockResolvedValue({ data: { session: { user: { id, is_anonymous: isAnonymous } } } });
}

// Minimal in-memory 'sets' table that enforces RLS like Postgres: a row owned by
// another user is invisible, and upserting its id fails with 42501.
function setsTable(uid: string) {
  const rlsError = { code: '42501', message: 'new row violates row-level security policy (USING expression) for table "sets"' };
  return {
    select: () => ({
      eq: (_col: string, userId: string) =>
        Promise.resolve({ data: db.filter((r) => r.user_id === userId), error: null }),
    }),
    insert: (row: Row) => {
      if (row.user_id !== uid) return Promise.resolve({ error: rlsError });
      if (db.some((r) => r.id === row.id)) return Promise.resolve({ error: { code: '23505', message: 'duplicate key' } });
      db.push({ ...row });
      return Promise.resolve({ error: null });
    },
    upsert: (row: Row) => {
      const existing = db.find((r) => r.id === row.id);
      if (existing && existing.user_id !== uid) return Promise.resolve({ error: rlsError });
      if (row.user_id !== uid) return Promise.resolve({ error: rlsError });
      if (existing) Object.assign(existing, row);
      else db.push({ ...row });
      return Promise.resolve({ error: null });
    },
    update: (patch: Row) => ({
      eq: (_col: string, id: string) => {
        db.filter((r) => r.id === id && r.user_id === uid).forEach((r) => Object.assign(r, patch));
        return Promise.resolve({ error: null });
      },
    }),
    delete: () => ({
      eq: (_col: string, id: string) => {
        db = db.filter((r) => !(r.id === id && r.user_id === uid));
        return Promise.resolve({ error: null });
      },
    }),
  };
}

const makeSet = (overrides: Partial<LottoSet>): LottoSet => ({
  id: 'set-x',
  userId: '',
  numbers: [1, 7, 14, 21, 28, 35],
  strongNumber: 3,
  setSize: 6,
  isDoubleLotto: false,
  isPinned: false,
  source: 'manual',
  filterConfig: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
});

const toRow = (s: LottoSet) => ({
  id: s.id,
  user_id: s.userId,
  numbers: s.numbers,
  strong_number: s.strongNumber,
  set_size: s.setSize,
  is_double_lotto: s.isDoubleLotto,
  is_pinned: s.isPinned,
  source: s.source,
  filter_config: s.filterConfig,
  created_at: s.createdAt,
});

beforeEach(() => {
  db = [];
  mockUuidCounter = 0;
  authListener = null;
  useSetStore.setState({ sets: [], pendingDeletes: [] });
  mockAuth.onAuthStateChange.mockImplementation((cb: any) => {
    authListener = cb;
    return { data: { subscription: { unsubscribe: jest.fn() } } };
  });
  let currentUid = '';
  mockAuth.getSession.mockImplementation(async () => ({ data: { session: { user: { id: currentUid } } } }));
  mockFrom.mockImplementation(() => {
    // Resolve uid from the latest getSession result synchronously via stored value
    return setsTable(activeUid);
  });
});

let activeUid = '';
function useUser(id: string, anon: boolean) {
  activeUid = id;
  signIn(id, anon);
}

describe('useSyncSets write containment (#317 review)', () => {
  it('keeps going when one write throws, and still ends offline', async () => {
    // The in-memory table returns error objects and never throws, so without this case the
    // containment path has no coverage: a refactor could restore the old abort silently.
    const broken = makeSet({ id: 'broken-set', userId: '', numbers: [1, 2, 3, 4, 5, 6] });
    const fine = makeSet({ id: 'fine-set', userId: '', numbers: [7, 8, 9, 10, 11, 12] });
    useSetStore.setState({ sets: [broken, fine] });
    useUser('user-7', false);

    const table = setsTable('user-7');
    mockFrom.mockImplementation(() => ({
      ...table,
      upsert: (row: Row) => {
        if (row.id === 'broken-set') return Promise.reject(new Error('transport died'));
        return table.upsert(row);
      },
    }));

    const { result } = await renderHook(() => useSyncSets());
    await waitFor(() => expect(result.current.status).toBe('offline'));

    // The run continued past the set that threw, and the one that could be written landed.
    expect(db.map((r) => r.id)).toContain('fine-set');
    expect(db.map((r) => r.id)).not.toContain('broken-set');
    // Nothing is lost: the set that could not be written is still local.
    expect(useSetStore.getState().sets.map((s) => s.id)).toContain('broken-set');
  });
});

describe('useSyncSets cross-account sync', () => {
  it('moves anonymous local sets to an existing Google account without losing either side', async () => {
    const anonSet = makeSet({ id: 'anon-set-1', userId: 'anon-1', numbers: [2, 4, 6, 8, 10, 12] });
    const anonSetNoOwner = makeSet({ id: 'anon-set-2', userId: '', numbers: [3, 5, 7, 9, 11, 13] });
    const googleSet = makeSet({ id: 'google-set-1', userId: 'google-2', numbers: [1, 2, 3, 4, 5, 6] });
    db = [toRow({ ...anonSet, userId: 'anon-1' }), toRow({ ...anonSetNoOwner, userId: 'anon-1' }), toRow(googleSet)];
    useSetStore.setState({ sets: [anonSet, anonSetNoOwner] });
    useUser('google-2', false);

    const { result } = await renderHook(() => useSyncSets());
    await waitFor(() => expect(result.current.status).toBe('synced'));

    const local = useSetStore.getState().sets;
    expect(local).toHaveLength(3);
    expect(local.map((s) => s.id)).toContain('google-set-1');
    expect(local.map((s) => s.id)).not.toContain('anon-set-1');
    expect(local.map((s) => s.id)).not.toContain('anon-set-2');
    const moved = local.filter((s) => s.id !== 'google-set-1');
    expect(moved.every((s) => s.userId === 'google-2')).toBe(true);
    expect(moved.map((s) => s.numbers.join(','))).toEqual(
      expect.arrayContaining(['2,4,6,8,10,12', '3,5,7,9,11,13']),
    );

    const googleRows = db.filter((r) => r.user_id === 'google-2');
    expect(googleRows).toHaveLength(3);
    expect(googleRows.map((r) => r.id).sort()).toEqual(local.map((s) => s.id).sort());
    // Original anonymous rows untouched
    expect(db.filter((r) => r.user_id === 'anon-1')).toHaveLength(2);
  });

  it('upserts a same-user local set with its original id', async () => {
    const local = makeSet({ id: 'same-1', userId: 'google-2' });
    useSetStore.setState({ sets: [local] });
    useUser('google-2', false);

    const { result } = await renderHook(() => useSyncSets());
    await waitFor(() => expect(result.current.status).toBe('synced'));

    expect(db).toEqual([expect.objectContaining({ id: 'same-1', user_id: 'google-2' })]);
    expect(useSetStore.getState().sets.map((s) => s.id)).toEqual(['same-1']);
  });

  it('syncs when the signed-in user id changes', async () => {
    useUser('anon-1', true);
    const { result } = await renderHook(() => useSyncSets());
    await waitFor(() => expect(result.current.status).toBe('synced'));

    const anonSet = makeSet({ id: 'anon-set-1', userId: 'anon-1' });
    db = [toRow(anonSet), toRow(makeSet({ id: 'google-set-1', userId: 'google-2' }))];
    useSetStore.setState({ sets: [anonSet] });
    useUser('google-2', false);

    await act(async () => {
      authListener?.('SIGNED_IN', { user: { id: 'google-2', is_anonymous: false } });
    });

    await waitFor(() => expect(useSetStore.getState().sets).toHaveLength(2));
    expect(db.filter((r) => r.user_id === 'google-2')).toHaveLength(2);
    expect(result.current.status).toBe('synced');
  });
});
