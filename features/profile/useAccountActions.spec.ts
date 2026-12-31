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
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = renderHook(() => useAccountActions());

    act(() => result.current.confirmDeleteAccount());
    expect(alertSpy.mock.calls[0][0]).toBe('Delete Account');

    await pressAlertButton(alertSpy, 0, 'Continue');
    expect(alertSpy.mock.calls[1][0]).toBe('Delete account permanently?');

    await pressAlertButton(alertSpy, 1, 'Delete permanently');

    expect(mockInvoke).toHaveBeenCalledWith('deleteAccount', { method: 'POST' });
    expect(mockSignOut).toHaveBeenCalled();
    expect(mockQueryClear).toHaveBeenCalled();
    expect(alertSpy.mock.calls[2][0]).toBe('Account deleted');
    expect(result.current.isDeletingAccount).toBe(false);
  });

  test('reports a failure and keeps the session when the server refuses', async () => {
    mockInvoke.mockResolvedValue({ data: { deleted: false }, error: null });
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = renderHook(() => useAccountActions());

    act(() => result.current.confirmDeleteAccount());
    await pressAlertButton(alertSpy, 0, 'Continue');
    await pressAlertButton(alertSpy, 1, 'Delete permanently');

    expect(mockSignOut).not.toHaveBeenCalled();
    expect(mockQueryClear).not.toHaveBeenCalled();
    expect(alertSpy.mock.calls[2][0]).toBe('Error');
  });
});

describe('sign out', () => {
  test('confirms, signs out and wipes the local data', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = renderHook(() => useAccountActions());

    act(() => result.current.confirmSignOut());
    expect(alertSpy.mock.calls[0][0]).toBe('Sign Out');

    await pressAlertButton(alertSpy, 0, 'Sign Out');

    expect(mockSignOut).toHaveBeenCalled();
    expect(mockQueryClear).toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledTimes(1);
  });

  test('keeps the local data when the sign-out call fails', async () => {
    mockSignOut.mockResolvedValue({ error: new Error('offline') });
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { result } = renderHook(() => useAccountActions());

    act(() => result.current.confirmSignOut());
    await pressAlertButton(alertSpy, 0, 'Sign Out');

    expect(mockQueryClear).not.toHaveBeenCalled();
    expect(alertSpy.mock.calls[1][0]).toBe('Error');
  });
});
