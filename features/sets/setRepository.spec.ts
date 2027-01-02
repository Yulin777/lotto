import type { LottoSet } from '@/lib/types';
import { insertSetRemote, updatePinRemote, deleteSetRemote, upsertSetRemote, fetchSetsRemote } from './setRepository';

const mockCaptureError = jest.fn();
jest.mock('@/lib/telemetry', () => ({
  telemetry: { captureError: (...args: unknown[]) => mockCaptureError(...args) },
}));

const mockGetSession = jest.fn();
const mockInsert = jest.fn();
const mockUpdate = jest.fn();
const mockUpdateEq = jest.fn();
const mockDelete = jest.fn();
const mockDeleteEq = jest.fn();
const mockUpsert = jest.fn();
const mockSelectEq = jest.fn();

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
      upsert: (...args: unknown[]) => mockUpsert(...args),
      select: () => ({ eq: (...eqArgs: unknown[]) => mockSelectEq(...eqArgs) }),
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
    // Signed out is a state, not a failure: the sync returns before it writes, so this
    // path reports nothing. Asserted, because a guard that only exists in a comment stays
    // green when it is inverted (#320 review).
    expect(mockCaptureError).not.toHaveBeenCalled();
  });

  test('reports a database error', async () => {
    mockGetSession.mockResolvedValue(session('user-9'));
    mockInsert.mockResolvedValue({ error: { message: 'duplicate key' } });

    const result = await insertSetRemote(lottoSet);

    expect(result).toEqual({ ok: false, reason: 'failed', message: 'duplicate key' });
    // The write failed and the sync will retry it, so it reports at error level with the
    // step and the reason as tags (#320).
    expect(mockCaptureError).toHaveBeenCalledWith(expect.any(Error), {
      tags: { feature: 'sets-sync', step: 'insert', reason: 'failed' },
      level: 'error',
    });
  });

  test('reports a thrown error as offline instead of throwing', async () => {
    mockGetSession.mockRejectedValue(new Error('offline'));

    const result = await insertSetRemote(lottoSet);

    // A thrown error is the transport failing, not the database rejecting the write, so
    // it reports 'offline' like the other three calls (#317 review).
    expect(result).toEqual({ ok: false, reason: 'offline', message: 'offline' });
    // Offline is a warning, not an error: the sync retries on the next foreground
    // and the person already sees the offline status (#339 review).
    expect(mockCaptureError).toHaveBeenCalledWith(expect.any(Error), {
      tags: { feature: 'sets-sync', step: 'insert', reason: 'offline' },
      level: 'warning',
    });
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

describe('upsertSetRemote (#317)', () => {
  test('writes the row for the user the sync already resolved, without asking for the session again', async () => {
    mockUpsert.mockResolvedValue({ error: null });

    const result = await upsertSetRemote(lottoSet, 'user-9');

    expect(result).toEqual({ ok: true, userId: 'user-9' });
    expect(mockGetSession).not.toHaveBeenCalled();
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'set-1', user_id: 'user-9' }),
      { onConflict: 'id' },
    );
  });

  test('reports an RLS failure with its code, so the sync can re-insert under a new id', async () => {
    mockUpsert.mockResolvedValue({ error: { message: 'new row violates row-level security policy', code: '42501' } });

    const result = await upsertSetRemote(lottoSet, 'user-9');

    expect(result).toEqual({
      ok: false,
      reason: 'failed',
      message: 'new row violates row-level security policy',
      code: '42501',
    });
    // The sync recovers from this by re-inserting under a new id, so it is a warning: a
    // device that ever held another account hits it once per set, and at error level it
    // would be the highest-volume event in the project (#320 review).
    expect(mockCaptureError).toHaveBeenCalledWith(expect.any(Error), {
      tags: { feature: 'sets-sync', step: 'upsert', reason: 'failed', code: '42501' },
      level: 'warning',
    });
  });
});

describe('fetchSetsRemote (#317)', () => {
  test('reads the rows for the signed-in user', async () => {
    mockGetSession.mockResolvedValue(session('user-9'));
    mockSelectEq.mockResolvedValue({ data: [{ id: 'set-1' }], error: null });

    const result = await fetchSetsRemote();

    expect(result).toEqual({ ok: true, userId: 'user-9', rows: [{ id: 'set-1' }] });
    expect(mockSelectEq).toHaveBeenCalledWith('user_id', 'user-9');
  });

  test('reports an offline read at warning level, like the writes (#339 review)', async () => {
    mockGetSession.mockResolvedValue(session('user-9'));
    mockSelectEq.mockRejectedValue(new Error('offline'));

    const result = await fetchSetsRemote();

    expect(result).toEqual({ ok: false, reason: 'offline', message: 'offline' });
    // The level rule is shared by every step; pinning insert alone would let a
    // narrowing put the foreground pull back at error level unnoticed.
    expect(mockCaptureError).toHaveBeenCalledWith(expect.any(Error), {
      tags: { feature: 'sets-sync', step: 'fetch', reason: 'offline' },
      level: 'warning',
    });
  });

  test('reports a failed read instead of returning an empty list', async () => {
    mockGetSession.mockResolvedValue(session('user-9'));
    mockSelectEq.mockResolvedValue({ data: null, error: { message: 'permission denied', code: '42501' } });

    const result = await fetchSetsRemote();

    expect(result.ok).toBe(false);
    expect(result).toMatchObject({ reason: 'failed', message: 'permission denied' });
  });
});
