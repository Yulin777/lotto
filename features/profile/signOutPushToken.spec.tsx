import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ProfileScreen } from './profileScreen';
import { registerForPushNotifications } from '@/features/notifications';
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

// Device + permission stubs so the real notification service can register a token.
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: async () => ({ status: 'granted' }),
  requestPermissionsAsync: async () => ({ status: 'granted' }),
  getExpoPushTokenAsync: async () => ({ data: 'ExponentPushToken[device-1]' }),
}));
jest.mock('expo-device', () => ({ isDevice: true }));
jest.mock('expo-constants', () => ({
  expoConfig: { version: '1.2.3' },
  ExecutionEnvironment: { StoreClient: 'storeClient' },
}));

// In-memory stand-in for the push_tokens table, plus a signed-in session.
const mockPushTokens: { user_id: string; token: string; platform: string }[] = [];
const mockCalls: string[] = [];
let mockDeleteError: Error | null = null;
const mockSignOut = jest.fn(async (_options?: { scope?: string }) => {
  mockCalls.push('signOut');
  return { error: null };
});

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'user-1' } } } }),
      signOut: (options?: { scope?: string }) => mockSignOut(options),
    },
    rpc: async (name: string, args: { p_token: string; p_platform: string }) => {
      if (name !== 'lotto_register_push_token') throw new Error(`unexpected rpc ${name}`);
      mockCalls.push('register');
      const exists = mockPushTokens.some((r) => r.user_id === 'user-1' && r.token === args.p_token);
      if (!exists) mockPushTokens.push({ user_id: 'user-1', token: args.p_token, platform: args.p_platform });
      return { error: null };
    },
    from: (table: string) => {
      if (table !== 'push_tokens') throw new Error(`unexpected table ${table}`);
      return {
        upsert: async (row: { user_id: string; token: string; platform: string }) => {
          mockCalls.push('upsert');
          const exists = mockPushTokens.some((r) => r.user_id === row.user_id && r.token === row.token);
          if (!exists) mockPushTokens.push(row);
          return { error: null };
        },
        delete: () => {
          const filters: [string, string][] = [];
          const run = async () => {
            mockCalls.push('delete');
            if (mockDeleteError) return { data: null, error: mockDeleteError };
            const removed: { id: string }[] = [];
            for (let i = mockPushTokens.length - 1; i >= 0; i--) {
              const row = mockPushTokens[i] as unknown as Record<string, string>;
              if (filters.every(([column, value]) => row[column] === value)) {
                removed.push({ id: `row-${i}` });
                mockPushTokens.splice(i, 1);
              }
            }
            return { data: removed, error: null };
          };
          const builder = {
            eq: (column: string, value: string) => {
              filters.push([column, value]);
              return builder;
            },
            // The real call selects the deleted rows to prove the row is gone.
            select: () => builder,
            then: (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
              run().then(onFulfilled, onRejected),
          };
          return builder;
        },
      };
    },
  },
}));

const mockRemoveClient = jest.fn().mockResolvedValue(undefined);
const mockQueryClear = jest.fn();
jest.mock('@/lib/queryClient', () => ({
  queryClient: { clear: () => mockQueryClear() },
  asyncStoragePersister: { removeClient: () => mockRemoveClient() },
}));

type AlertButton = { text?: string; onPress?: () => void };

const confirmSignOut = async (alertSpy: jest.SpyInstance) => {
  const { getByText } = await render(withQueryClient(<ProfileScreen />));
  await fireEvent.press(getByText('Sign Out'));
  const buttons = (alertSpy.mock.calls.at(-1)?.[2] ?? []) as AlertButton[];
  const confirm = buttons.find((b) => b.text === 'Sign Out');
  if (!confirm) throw new Error('no confirm button');
  await act(async () => {
    confirm.onPress?.();
  });
};

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockPushTokens.length = 0;
  mockCalls.length = 0;
  mockDeleteError = null;
  useSetStore.setState({
    sets: [{ id: 's1', numbers: [1, 2, 3, 4, 5, 6], strongNumber: 1 } as never],
    pendingDeletes: [],
  });
  mockUseAuth.mockReturnValue({
    user: { id: 'user-1', email: 'test@example.com', is_anonymous: false },
    isLoading: false,
    isAnonymous: false,
    session: null,
  });
});

describe('sign-out removes this device from the account’s draw alerts (#107)', () => {
  it('deletes the push_tokens row before signing out', async () => {
    const { granted } = await registerForPushNotifications();
    expect(granted).toBe(true);
    expect(mockPushTokens).toEqual([
      { user_id: 'user-1', token: 'ExponentPushToken[device-1]', platform: 'ios' },
    ]);

    const alertSpy = jest.spyOn(Alert, 'alert');
    await confirmSignOut(alertSpy);

    await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
    expect(mockPushTokens).toEqual([]);
    expect(mockCalls.indexOf('delete')).toBeGreaterThanOrEqual(0);
    expect(mockCalls.indexOf('delete')).toBeLessThan(mockCalls.indexOf('signOut'));
    expect(useSetStore.getState().sets).toEqual([]);
  });

  it("leaves the account's other devices registered", async () => {
    const { granted } = await registerForPushNotifications();
    expect(granted).toBe(true);
    mockPushTokens.push({ user_id: 'user-1', token: 'ExponentPushToken[ipad]', platform: 'ios' });

    const alertSpy = jest.spyOn(Alert, 'alert');
    await confirmSignOut(alertSpy);

    await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
    expect(mockPushTokens).toEqual([
      { user_id: 'user-1', token: 'ExponentPushToken[ipad]', platform: 'ios' },
    ]);
  });

  it('still signs out and clears local data when the token delete fails', async () => {
    mockDeleteError = new Error('offline');
    mockPushTokens.push({ user_id: 'user-1', token: 'ExponentPushToken[device-1]', platform: 'ios' });

    const alertSpy = jest.spyOn(Alert, 'alert');
    await confirmSignOut(alertSpy);

    await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
    expect(useSetStore.getState().sets).toEqual([]);
    expect(mockRemoveClient).toHaveBeenCalled();
    const warned = alertSpy.mock.calls.some(([, message]) =>
      String(message).includes('could not be reached'),
    );
    expect(warned).toBe(true);
  });
});
