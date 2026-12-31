import { insertSetRemote, updatePinRemote, deleteSetRemote } from './setRepository';
import type { LottoSet } from '@/lib/types';

const mockGetSession = jest.fn();
const mockInsert = jest.fn();
const mockUpdate = jest.fn();
const mockUpdateEq = jest.fn();
const mockDelete = jest.fn();
const mockDeleteEq = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: () => mockGetSession() },
    from: () => ({
      insert: (...args: unknown[]) => mockInsert(...args),
      update: (...args: unknown[]) => {
        mockUpdate(...args);
        return { eq: (...eqArgs: unknown[]) => mockUpdateEq(...eqArgs) };
      },
      delete: () => {
        mockDelete();
        return { eq: (...eqArgs: unknown[]) => mockDeleteEq(...eqArgs) };
      },
    }),
  },
}));

const lottoSet: LottoSet = {
  id: 'set-1',
  userId: 'user-1',
  numbers: [1, 2, 3, 4, 5, 6],
  strongNumber: 1,
  setSize: 6,
  isDoubleLotto: false,
  isPinned: false,
  source: 'manual',
  filterConfig: null,
  createdAt: '2026-12-29T10:00:00.000Z',
};

const session = (userId: string | null) => ({
  data: { session: userId ? { user: { id: userId } } : null },
});

let warnSpy: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  warnSpy.mockRestore();
});

describe('insertSetRemote', () => {
  test('writes the row for the signed-in user and reports the owner', async () => {
    mockGetSession.mockResolvedValue(session('user-9'));
    mockInsert.mockResolvedValue({ error: null });

    const result = await insertSetRemote({ ...lottoSet, userId: '' });

    expect(result).toEqual({ ok: true, userId: 'user-9' });
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'set-1', user_id: 'user-9', strong_number: 1, set_size: 6 }),
    );
  });

  test("falls back to the set's own user id when there is no session", async () => {
    mockGetSession.mockResolvedValue(session(null));
    mockInsert.mockResolvedValue({ error: null });

    const result = await insertSetRemote(lottoSet);

    expect(result).toEqual({ ok: true, userId: 'user-1' });
  });

  test('reports a missing user without writing', async () => {
    mockGetSession.mockResolvedValue(session(null));

    const result = await insertSetRemote({ ...lottoSet, userId: '' });

    expect(result).toEqual({ ok: false, reason: 'no-session', message: 'no authenticated user' });
    expect(mockInsert).not.toHaveBeenCalled();
  });

  test('reports a database error', async () => {
    mockGetSession.mockResolvedValue(session('user-9'));
    mockInsert.mockResolvedValue({ error: { message: 'duplicate key' } });

    const result = await insertSetRemote(lottoSet);

    expect(result).toEqual({ ok: false, reason: 'failed', message: 'duplicate key' });
  });

  test('reports a thrown error instead of throwing', async () => {
    mockGetSession.mockRejectedValue(new Error('offline'));

    const result = await insertSetRemote(lottoSet);

    expect(result).toEqual({ ok: false, reason: 'failed', message: 'offline' });
  });
});

describe('updatePinRemote', () => {
  test('updates the row for the signed-in user', async () => {
    mockGetSession.mockResolvedValue(session('user-9'));
    mockUpdateEq.mockResolvedValue({ error: null });

    const result = await updatePinRemote('set-1', true);

    expect(result).toEqual({ ok: true, userId: 'user-9' });
    expect(mockUpdate).toHaveBeenCalledWith({ is_pinned: true });
    expect(mockUpdateEq).toHaveBeenCalledWith('id', 'set-1');
  });

  test('does nothing without a session', async () => {
    mockGetSession.mockResolvedValue(session(null));

    const result = await updatePinRemote('set-1', true);

    expect(result).toEqual({ ok: false, reason: 'no-session', message: 'no authenticated user' });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test('reports a database error', async () => {
    mockGetSession.mockResolvedValue(session('user-9'));
    mockUpdateEq.mockResolvedValue({ error: { message: 'permission denied' } });

    expect(await updatePinRemote('set-1', false)).toEqual({
      ok: false,
      reason: 'failed',
      message: 'permission denied',
    });
  });
});

describe('deleteSetRemote', () => {
  test('deletes the row for the signed-in user', async () => {
    mockGetSession.mockResolvedValue(session('user-9'));
    mockDeleteEq.mockResolvedValue({ error: null });

    const result = await deleteSetRemote('set-1');

    expect(result).toEqual({ ok: true, userId: 'user-9' });
    expect(mockDeleteEq).toHaveBeenCalledWith('id', 'set-1');
  });

  test('does nothing without a session', async () => {
    mockGetSession.mockResolvedValue(session(null));

    const result = await deleteSetRemote('set-1');

    expect(result).toEqual({ ok: false, reason: 'no-session', message: 'no authenticated user' });
    expect(mockDelete).not.toHaveBeenCalled();
  });

  test('reports a database error', async () => {
    mockGetSession.mockResolvedValue(session('user-9'));
    mockDeleteEq.mockResolvedValue({ error: { message: 'not found' } });

    expect(await deleteSetRemote('set-1')).toEqual({
      ok: false,
      reason: 'failed',
      message: 'not found',
    });
  });
});
