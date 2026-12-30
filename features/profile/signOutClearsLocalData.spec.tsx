import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { ProfileScreen } from './profileScreen';
import { useSetStore } from '@/features/sets/setStore';
import { useSubscriptionStore } from '@/features/subscription/subscriptionStore';

const mockUseAuth = jest.fn();
jest.mock('@/features/auth', () => ({ useAuth: () => mockUseAuth() }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const mockSignOut = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { signOut: (...a: unknown[]) => mockSignOut(...a) } } }));

const mockUnregisterPushNotifications = jest.fn(async () => true);
jest.mock('@/features/notifications', () => ({
  registerForPushNotifications: jest.fn(),
  unregisterPushNotifications: () => mockUnregisterPushNotifications(),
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
  useSubscriptionStore.getState().setPro(true);
};

const confirmSignOut = async () => {
  const alertSpy = jest.spyOn(Alert, 'alert');
  const { getByText } = render(<ProfileScreen />);
  fireEvent.press(getByText('Sign Out'));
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

  it('wipes sets, Pro flag and the persisted query cache after a successful sign-out', async () => {
    mockSignOut.mockResolvedValue({ error: null });
    await confirmSignOut();
    await waitFor(() => expect(mockRemoveClient).toHaveBeenCalled());
    expect(useSetStore.getState().sets).toEqual([]);
    expect(useSetStore.getState().pendingDeletes).toEqual([]);
    expect(useSubscriptionStore.getState().isPro).toBe(false);
    expect(mockQueryClear).toHaveBeenCalled();
  });

  it('drops the local session and clears local data when the server cannot be reached', async () => {
    mockSignOut.mockResolvedValue({ error: new Error('offline') });
    const alertSpy = jest.spyOn(Alert, 'alert');
    await confirmSignOut();
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' }));
    expect(useSetStore.getState().sets).toEqual([]);
    expect(mockRemoveClient).toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalled();
  });
});
