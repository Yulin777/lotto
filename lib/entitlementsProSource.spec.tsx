import React from 'react';
import { renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEntitlements } from './entitlements';

const mockSubscriptionRow = jest.fn();
const mockSmartPicksUsed = jest.fn();

jest.mock('./supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'user-1' } } } }) },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: () => mockSubscriptionRow() }) }),
    }),
    rpc: () => mockSmartPicksUsed(),
  },
}));

const renderEntitlements = async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return await renderHook(() => useEntitlements(), { wrapper });
};

const originalOverride = process.env.EXPO_PUBLIC_DISABLE_DEV_PRO;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockSmartPicksUsed.mockResolvedValue({ data: 0, error: null });
  // A release build: the dev override is off, so only the server can grant Pro.
  process.env.EXPO_PUBLIC_DISABLE_DEV_PRO = '1';
});

afterEach(() => {
  if (originalOverride === undefined) delete process.env.EXPO_PUBLIC_DISABLE_DEV_PRO;
  else process.env.EXPO_PUBLIC_DISABLE_DEV_PRO = originalOverride;
});

describe('Pro comes from the server only (#38)', () => {
  it('ignores a Pro flag written into device storage', async () => {
    // The shape the removed local subscriptionStore used to persist.
    await AsyncStorage.setItem(
      'subscription-storage',
      JSON.stringify({ state: { isPro: true }, version: 0 }),
    );
    mockSubscriptionRow.mockResolvedValue({ data: null, error: null });

    const { result } = await renderEntitlements();

    await waitFor(() => expect(mockSubscriptionRow).toHaveBeenCalled());
    await waitFor(() => expect(result.current.isPro).toBe(false));
    expect(result.current.setLimit).not.toBe(Infinity);
  });

  it('grants Pro from an active server subscription', async () => {
    mockSubscriptionRow.mockResolvedValue({ data: { status: 'active', expires_at: null }, error: null });

    const { result } = await renderEntitlements();

    await waitFor(() => expect(result.current.isPro).toBe(true));
    expect(result.current.setLimit).toBe(Infinity);
  });

  it('does not grant Pro from an expired server subscription', async () => {
    mockSubscriptionRow.mockResolvedValue({
      data: { status: 'active', expires_at: '2020-01-01T00:00:00Z' },
      error: null,
    });

    const { result } = await renderEntitlements();

    await waitFor(() => expect(mockSubscriptionRow).toHaveBeenCalled());
    expect(result.current.isPro).toBe(false);
  });

  it('ignores the dev override in a release build', async () => {
    // A release bundle must answer from the server row, not from the override:
    // with the override on in every build, a shipped app granted Pro to everyone
    // and never read the row at all (#38 review).
    const previous = (globalThis as { __DEV__?: boolean }).__DEV__;
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    delete process.env.EXPO_PUBLIC_DISABLE_DEV_PRO;
    mockSubscriptionRow.mockResolvedValue({ data: null, error: null });

    const { result } = await renderEntitlements();

    await waitFor(() => expect(mockSubscriptionRow).toHaveBeenCalled());
    expect(result.current.isPro).toBe(false);

    (globalThis as { __DEV__?: boolean }).__DEV__ = previous;
  });

  it('keeps the dev override while it is on', async () => {
    delete process.env.EXPO_PUBLIC_DISABLE_DEV_PRO;
    mockSubscriptionRow.mockResolvedValue({ data: null, error: null });

    const { result } = await renderEntitlements();

    await waitFor(() => expect(mockSubscriptionRow).toHaveBeenCalled());
    expect(result.current.isPro).toBe(true);
  });
});
