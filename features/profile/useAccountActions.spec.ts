import { renderHook, act } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { useAccountActions, clearLocalUserData } from './useAccountActions';
import { useSetStore } from '@/features/sets/setStore';
import { useUIStore } from '@/features/ui/uiStore';

const mockInvoke = jest.fn();
const mockSignOut = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { signOut: (...args: unknown[]) => mockSignOut(...args) },
    functions: { invoke: (...args: unknown[]) => mockInvoke(...args) },
  },
}));

const mockRemoveClient = jest.fn().mockResolvedValue(undefined);
const mockQueryClear = jest.fn();
jest.mock('@/lib/queryClient', () => ({
  queryClient: { clear: () => mockQueryClear() },
  asyncStoragePersister: { removeClient: () => mockRemoveClient() },
}));

const mockUnregister = jest.fn();
const mockRegister = jest.fn();
jest.mock('@/features/notifications', () => ({
  unregisterPushNotifications: (...args: unknown[]) => mockUnregister(...args),
  registerForPushNotifications: (...args: unknown[]) => mockRegister(...args),
}));

const mockCaptureError = jest.fn();
jest.mock('@/lib/telemetry', () => ({
  telemetry: { captureError: (...args: unknown[]) => mockCaptureError(...args) },
}));

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ router: { replace: (...args: unknown[]) => mockReplace(...args) } }));

type AlertButton = { text?: string; style?: string; onPress?: () => void | Promise<void> };

/** Press the button with this text on the alert recorded at `callIndex`. */
async function pressAlertButton(alertSpy: jest.SpyInstance, callIndex: number, text: string) {
  const buttons = (alertSpy.mock.calls[callIndex]?.[2] ?? []) as AlertButton[];
  const button = buttons.find((b) => b.text === text);
  if (!button) throw new Error(`no "${text}" button in alert ${callIndex}`);
  await act(async () => {
    await button.onPress?.();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  useUIStore.setState({ language: 'en' });
  useSetStore.setState({ sets: [], pendingDeletes: [] });
  mockSignOut.mockResolvedValue({ error: null });
  mockUnregister.mockResolvedValue(true);
  mockRegister.mockResolvedValue({ granted: true });
});

describe('clearLocalUserData', () => {
  test('drops the stored sets and clears the query cache', async () => {
    useSetStore.setState({
      sets: [
        { id: 's1', numbers: [1, 2, 3, 4, 5, 6], strongNumber: 1, createdAt: '2026-12-29', isPinned: false, source: 'manual' },
      ] as never,
      pendingDeletes: [],
    });

    await clearLocalUserData();

    expect(useSetStore.getState().sets).toHaveLength(0);
    expect(mockQueryClear).toHaveBeenCalled();
    expect(mockRemoveClient).toHaveBeenCalled();
  });
});

describe('delete account', () => {
  test('asks twice, then deletes, signs out and wipes local data', async () => {
    mockInvoke.mockResolvedValue({ data: { deleted: true }, error: null });
    // Seed real local state: the flow's promise is that it is gone afterwards, and a
    // call-order assertion cannot show that (#324).
    useSetStore.setState({
      sets: [
        { id: 's1', numbers: [1, 2, 3, 4, 5, 6], strongNumber: 1, createdAt: '2026-12-29', isPinned: false, source: 'manual' },
      ] as never,
      pendingDeletes: ['gone-1'],
    });
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = await renderHook(() => useAccountActions());

    await act(() => result.current.confirmDeleteAccount());
    expect(alertSpy.mock.calls[0][0]).toBe('Delete Account');

    await pressAlertButton(alertSpy, 0, 'Continue');
    expect(alertSpy.mock.calls[1][0]).toBe('Delete account permanently?');

    await pressAlertButton(alertSpy, 1, 'Delete permanently');

    expect(mockUnregister).toHaveBeenCalledTimes(1);
    expect(mockUnregister.mock.invocationCallOrder[0]).toBeLessThan(mockInvoke.mock.invocationCallOrder[0]);
    expect(mockInvoke).toHaveBeenCalledWith('deleteAccount', { method: 'POST' });
    expect(mockSignOut).toHaveBeenCalled();
    expect(mockQueryClear).toHaveBeenCalled();
    expect(alertSpy.mock.calls[2][0]).toBe('Account deleted');
    expect(alertSpy.mock.calls[2][1]).toBe('Your account and all your data have been deleted.');
    expect(result.current.isDeletingAccount).toBe(false);
    // The behaviour, not the calls: nothing of the deleted account is left on the device.
    expect(useSetStore.getState().sets).toEqual([]);
    expect(useSetStore.getState().pendingDeletes).toEqual([]);
  });

  test('reports a failure and keeps the session when the server refuses', async () => {
    mockInvoke.mockResolvedValue({ data: { deleted: false }, error: null });
    useSetStore.setState({
      sets: [
        { id: 'keep-1', numbers: [2, 4, 6, 8, 10, 12], strongNumber: 2, createdAt: '2026-12-29', isPinned: false, source: 'manual' },
      ] as never,
      pendingDeletes: [],
    });
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = await renderHook(() => useAccountActions());

    await act(() => result.current.confirmDeleteAccount());
    await pressAlertButton(alertSpy, 0, 'Continue');
    await pressAlertButton(alertSpy, 1, 'Delete permanently');

    expect(mockSignOut).not.toHaveBeenCalled();
    expect(mockQueryClear).not.toHaveBeenCalled();
    expect(alertSpy.mock.calls[2][0]).toBe('Error');
    // A failure leaves the account and the device as they were (#324).
    expect(useSetStore.getState().sets.map((s) => s.id)).toEqual(['keep-1']);
    // The alert tells the person nothing about why; telemetry is the only record (#315).
    expect(mockCaptureError).toHaveBeenCalledWith(expect.any(Error), {
      tags: { mutation: 'deleteAccount' },
    });
  });

  test('a stale session offers a real sign-in and puts the push token back (#46 review)', async () => {
    const refusal = new Error('unauthorized');
    (refusal as unknown as { context: { json: () => Promise<{ reason: string }> } }).context = {
      json: async () => ({ reason: 'Fresh sign-in required' }),
    };
    mockInvoke.mockResolvedValue({ data: null, error: refusal });
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = await renderHook(() => useAccountActions());

    await act(() => result.current.confirmDeleteAccount());
    await pressAlertButton(alertSpy, 0, 'Continue');
    await pressAlertButton(alertSpy, 1, 'Delete permanently');

    // The account is still there, so the token that was removed comes back.
    expect(mockRegister).toHaveBeenCalledTimes(1);
    expect(alertSpy.mock.calls[2][0]).toBe('Sign in again to delete');

    // And the alert's action really re-authenticates instead of only advising it.
    await pressAlertButton(alertSpy, 2, 'Sign in again');
    expect(mockSignOut).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/modal/signIn');
  });
});

describe('push-token telemetry (#320, #363 review)', () => {
  test('captures when the token may have outlived the deleted account', async () => {
    mockUnregister.mockResolvedValue(false);
    mockInvoke.mockResolvedValue({ data: { deleted: true }, error: null });
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = await renderHook(() => useAccountActions());
    await act(() => result.current.confirmDeleteAccount());
    await pressAlertButton(alertSpy, 0, 'Continue');
    await pressAlertButton(alertSpy, 1, 'Delete permanently');
    expect(mockCaptureError).toHaveBeenCalledWith(expect.any(Error), {
      tags: { mutation: 'removePushTokenOnDelete' },
    });
  });

  test('does not capture a failed token restore (already reported / permission choice)', async () => {
    const refusal = new Error('unauthorized');
    (refusal as unknown as { context: { json: () => Promise<{ reason: string }> } }).context = {
      json: async () => ({ reason: 'Fresh sign-in required' }),
    };
    mockInvoke.mockResolvedValue({ data: null, error: refusal });
    mockRegister.mockResolvedValue({ granted: false });
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = await renderHook(() => useAccountActions());
    await act(() => result.current.confirmDeleteAccount());
    await pressAlertButton(alertSpy, 0, 'Continue');
    await pressAlertButton(alertSpy, 1, 'Delete permanently');
    expect(mockRegister).toHaveBeenCalledTimes(1);
    expect(mockCaptureError).not.toHaveBeenCalled();
  });
});

describe('sign out', () => {
  test('confirms, signs out and wipes the local data', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = await renderHook(() => useAccountActions());

    await act(() => result.current.confirmSignOut());
    expect(alertSpy.mock.calls[0][0]).toBe('Sign Out');

    await pressAlertButton(alertSpy, 0, 'Sign Out');

    expect(mockUnregister).toHaveBeenCalledTimes(1);
    expect(mockUnregister.mock.invocationCallOrder[0]).toBeLessThan(mockSignOut.mock.invocationCallOrder[0]);
    expect(mockSignOut).toHaveBeenCalled();
    expect(mockQueryClear).toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledTimes(1);
  });

  test('falls back to a local sign-out offline, wipes, and warns', async () => {
    mockSignOut
      .mockResolvedValueOnce({ error: new Error('offline') })
      .mockResolvedValueOnce({ error: null });
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = await renderHook(() => useAccountActions());

    await act(() => result.current.confirmSignOut());
    await pressAlertButton(alertSpy, 0, 'Sign Out');

    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(mockQueryClear).toHaveBeenCalled();
    expect(alertSpy.mock.calls[1][0]).toBe('Error');
  });

  test('keeps the local data when even the local sign-out fails', async () => {
    mockSignOut.mockResolvedValue({ error: new Error('offline') });
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = await renderHook(() => useAccountActions());

    await act(() => result.current.confirmSignOut());
    await pressAlertButton(alertSpy, 0, 'Sign Out');

    expect(mockQueryClear).not.toHaveBeenCalled();
    expect(alertSpy.mock.calls[1][0]).toBe('Error');
  });
});

describe('push-token ordering and re-entry (#96/#107)', () => {
  test('sign-out warns when the token row could not be removed', async () => {
    mockUnregister.mockResolvedValue(false);
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = await renderHook(() => useAccountActions());

    await act(() => result.current.confirmSignOut());
    await pressAlertButton(alertSpy, 0, 'Sign Out');

    expect(mockSignOut).toHaveBeenCalled();
    expect(mockQueryClear).toHaveBeenCalled();
    expect(alertSpy.mock.calls[1][0]).toBe('Error');
  });

  test('delete proceeds even when token removal fails', async () => {
    mockUnregister.mockResolvedValue(false);
    mockInvoke.mockResolvedValue({ data: { deleted: true }, error: null });
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = await renderHook(() => useAccountActions());

    await act(() => result.current.confirmDeleteAccount());
    await pressAlertButton(alertSpy, 0, 'Continue');
    await pressAlertButton(alertSpy, 1, 'Delete permanently');

    expect(mockInvoke).toHaveBeenCalledTimes(1);
    expect(alertSpy.mock.calls[2][0]).toBe('Account deleted');
  });

  test('double-pressing delete invokes the server once', async () => {
    let resolveInvoke: (value: unknown) => void = () => undefined;
    mockInvoke.mockReturnValue(new Promise((resolve) => { resolveInvoke = resolve; }));
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = await renderHook(() => useAccountActions());

    await act(() => result.current.confirmDeleteAccount());
    await pressAlertButton(alertSpy, 0, 'Continue');
    const buttons = (alertSpy.mock.calls[1]?.[2] ?? []) as AlertButton[];
    const confirm = buttons.find((b) => b.text === 'Delete permanently');
    if (!confirm?.onPress) throw new Error('no confirm button');
    await act(async () => {
      confirm.onPress?.();
      confirm.onPress?.();
    });
    expect(mockInvoke).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveInvoke({ data: { deleted: true }, error: null });
    });
    expect(result.current.isDeletingAccount).toBe(false);
  });
});

describe('sign in again after a freshness refusal (#46 review 187-1/187-3)', () => {
  const refusal = new Error('unauthorized');
  (refusal as unknown as { context: { json: () => Promise<{ reason: string }> } }).context = {
    json: async () => ({ reason: 'Fresh sign-in required' }),
  };

  const startRefusal = async () => {
    mockInvoke.mockResolvedValue({ data: null, error: refusal });
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = await renderHook(() => useAccountActions());
    await act(() => result.current.confirmDeleteAccount());
    await pressAlertButton(alertSpy, 0, 'Continue');
    await pressAlertButton(alertSpy, 1, 'Delete permanently');
    return alertSpy;
  };

  test('signs out, drops this account data, and opens the sign-in screen', async () => {
    const alertSpy = await startRefusal();

    // The refusal alert's action button is the one that runs signInAgain.
    await pressAlertButton(alertSpy, 2, 'Sign in again');

    expect(mockSignOut).toHaveBeenCalled();
    // The device must not carry the previous account's sets into whoever signs in
    // next; they come back from the server on the next sync.
    expect(mockQueryClear).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/modal/signIn');
  });

  test('falls back to dropping only the local session when sign-out errors', async () => {
    mockSignOut.mockResolvedValue({ error: new Error('offline') });
    const alertSpy = await startRefusal();

    await pressAlertButton(alertSpy, 2, 'Sign in again');

    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(mockReplace).toHaveBeenCalledWith('/modal/signIn');
  });
});
