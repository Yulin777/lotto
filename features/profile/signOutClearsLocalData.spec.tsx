import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { ProfileScreen } from './profileScreen';
import { useSetStore } from '@/features/sets/setStore';

// ProfileScreen's notification switch is a mutation now (#101), so the screen needs a
// query client like every other mutation host.
function withQueryClient(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } });
  return <QueryClientProvider client={client}>{ui}</QueryClientProvider>;
}


const mockUseAuth = jest.fn();
jest.mock('@/features/auth', () => ({ useAuth: () => mockUseAuth() }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const mockSignOut = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { signOut: (...a: unknown[]) => mockSignOut(...a) } } }));

const mockUnregisterPushNotifications = jest.fn(async () => true);
jest.mock('@/features/notifications', () => ({
  registerForPushNotifications: jest.fn(),
  unregisterPushNotifications: () => mockUnregisterPushNotifications(),
  useNotificationToggle: () => ({ mutate: jest.fn(), isPending: false }),
}));

const mockRemoveClient = jest.fn().mockResolvedValue(undefined);
const mockQueryClear = jest.fn();
jest.mock('@/lib/queryClient', () => ({
  queryClient: { clear: () => mockQueryClear() },
  asyncStoragePersister: { removeClient: () => mockRemoveClient() },
}));

type AlertButton = { text?: string; onPress?: () => void };

const seedLocalData = () => {
  useSetStore.setState({
    sets: [{ id: 's1', numbers: [1, 2, 3, 4, 5, 6], strongNumber: 1 } as never],
    pendingDeletes: ['gone'],
  });
};

const confirmSignOut = async () => {
  const alertSpy = jest.spyOn(Alert, 'alert');
  const { getByText } = await render(withQueryClient(<ProfileScreen />));
  await fireEvent.press(getByText('Sign Out'));
  const buttons = (alertSpy.mock.calls.at(-1)?.[2] ?? []) as AlertButton[];
  const confirm = buttons.find((b) => b.text === 'Sign Out');
  if (!confirm) throw new Error('no confirm button');
  await act(async () => {
    confirm.onPress?.();
  });
};

describe('sign-out clears local user data', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', email: 'test@example.com', is_anonymous: false },
      isLoading: false,
      isAnonymous: false,
      session: null,
    });
    seedLocalData();
  });

  it('wipes sets and the persisted query cache after a successful sign-out', async () => {
    mockSignOut.mockResolvedValue({ error: null });
    await confirmSignOut();
    await waitFor(() => expect(mockRemoveClient).toHaveBeenCalled());
    expect(useSetStore.getState().sets).toEqual([]);
    expect(useSetStore.getState().pendingDeletes).toEqual([]);
    expect(mockQueryClear).toHaveBeenCalled();
  });

  it('drops the local session and clears local data when the server cannot be reached', async () => {
    // The server call fails, the local one succeeds: the session is gone, so the
    // device data goes with it and the user hears that alerts may keep arriving.
    mockSignOut.mockImplementation(async (options?: { scope?: string }) =>
      options?.scope === 'local' ? { error: null } : { error: new Error('offline') },
    );
    const alertSpy = jest.spyOn(Alert, 'alert');
    await confirmSignOut();
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' }));
    expect(useSetStore.getState().sets).toEqual([]);
    expect(mockRemoveClient).toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalled();
  });

  it('keeps local data when the session could not be ended at all', async () => {
    // Neither the server nor the local sign-out worked, so the session is still
    // live: wiping the device would lose data for an account that is still on.
    mockSignOut.mockResolvedValue({ error: new Error('offline') });
    const alertSpy = jest.spyOn(Alert, 'alert');
    await confirmSignOut();

    await waitFor(() => expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' }));
    expect(useSetStore.getState().sets.length).toBeGreaterThan(0);
    expect(mockRemoveClient).not.toHaveBeenCalled();
    expect(alertSpy.mock.calls.at(-1)?.[1]).toBe('Could not sign out. Check your connection and try again; nothing was removed from this device.');
  });
});