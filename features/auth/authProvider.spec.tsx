import React from 'react';
import { act, render, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { AuthProvider, useAuth } from './authProvider';
import { deliverCaptchaToken, pendingCaptchaRequestId, resetCaptchaState } from '@/lib/captcha';

// Mock supabase
const mockGetSession = jest.fn();
const mockSignInAnonymously = jest.fn();
const mockOnAuthStateChange = jest.fn();
const mockUnsubscribe = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: (...args: unknown[]) => mockGetSession(...args),
      signInAnonymously: (...args: unknown[]) => mockSignInAnonymously(...args),
      onAuthStateChange: (...args: unknown[]) => mockOnAuthStateChange(...args),
    },
  },
}));

function AuthConsumer() {
  const { user, isLoading, isAnonymous } = useAuth();
  return (
    <>
      <Text testID="loading">{String(isLoading)}</Text>
      <Text testID="userId">{user?.id ?? 'none'}</Text>
      <Text testID="isAnonymous">{String(isAnonymous)}</Text>
    </>
  );
}

const mockSession = (overrides?: { is_anonymous?: boolean }) => ({
  access_token: 'test-token',
  refresh_token: 'test-refresh',
  expires_in: 3600,
  token_type: 'bearer' as const,
  user: {
    id: 'test-uid-123',
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-01-01',
    is_anonymous: overrides?.is_anonymous ?? true,
  },
});

beforeEach(() => {
  jest.clearAllMocks();
  mockOnAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: mockUnsubscribe } },
  });
});

describe('AuthProvider', () => {
  it('calls signInAnonymously when no existing session', async () => {
    // v14's render awaits pending work, so the loading frame is only observable
    // while the session read is still open: hold it with a deferred, assert,
    // then settle it.
    let settleSession: (value: { data: { session: null } }) => void = () => {};
    mockGetSession.mockReturnValue(
      new Promise((resolve) => {
        settleSession = resolve;
      }),
    );
    mockSignInAnonymously.mockResolvedValue({ data: { session: mockSession() } });

    const { getByTestId } = await render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    // Initially loading
    expect(getByTestId('loading').props.children).toBe('true');

    await act(async () => {
      settleSession({ data: { session: null } });
    });

    await waitFor(() => {
      expect(getByTestId('loading').props.children).toBe('false');
    });

    expect(mockGetSession).toHaveBeenCalledTimes(1);
    expect(mockSignInAnonymously).toHaveBeenCalledTimes(1);
    expect(getByTestId('userId').props.children).toBe('test-uid-123');
    expect(getByTestId('isAnonymous').props.children).toBe('true');
  });

  it('restores existing session without calling signInAnonymously', async () => {
    mockGetSession.mockResolvedValue({ data: { session: mockSession() } });

    const { getByTestId } = await render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('loading').props.children).toBe('false');
    });

    expect(mockGetSession).toHaveBeenCalledTimes(1);
    expect(mockSignInAnonymously).not.toHaveBeenCalled();
    expect(getByTestId('userId').props.children).toBe('test-uid-123');
  });

  it('falls back to signInAnonymously when session restore fails', async () => {
    mockGetSession.mockRejectedValue(new Error('SecureStore corrupted'));
    mockSignInAnonymously.mockResolvedValue({ data: { session: mockSession() } });

    const { getByTestId } = await render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('loading').props.children).toBe('false');
    });

    expect(mockSignInAnonymously).toHaveBeenCalledTimes(1);
    expect(getByTestId('userId').props.children).toBe('test-uid-123');
  });

  it('exposes isAnonymous from user.is_anonymous', async () => {
    mockGetSession.mockResolvedValue({
      data: { session: mockSession({ is_anonymous: false }) },
    });

    const { getByTestId } = await render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('isAnonymous').props.children).toBe('false');
    });
  });

  it('sets isLoading false and user null when both getSession and signInAnonymously fail', async () => {
    mockGetSession.mockRejectedValue(new Error('SecureStore corrupted'));
    mockSignInAnonymously.mockRejectedValue(new Error('Network offline'));

    const { getByTestId } = await render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('loading').props.children).toBe('false');
    });

    expect(getByTestId('userId').props.children).toBe('none');
  });

  it('updates session when onAuthStateChange fires after init', async () => {
    let authChangeCallback: (event: string, session: unknown) => void;
    mockOnAuthStateChange.mockImplementation((cb: (event: string, session: unknown) => void) => {
      authChangeCallback = cb;
      return { data: { subscription: { unsubscribe: mockUnsubscribe } } };
    });
    mockGetSession.mockResolvedValue({ data: { session: mockSession() } });

    const { getByTestId } = await render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('loading').props.children).toBe('false');
    });

    expect(getByTestId('userId').props.children).toBe('test-uid-123');

    // Simulate auth state change (e.g., token refresh or future OAuth upgrade)
    const upgradedSession = mockSession({ is_anonymous: false });
    upgradedSession.user.id = 'upgraded-uid-456';

    await waitFor(() => {
      authChangeCallback('TOKEN_REFRESHED', upgradedSession);
    });

    await waitFor(() => {
      expect(getByTestId('userId').props.children).toBe('upgraded-uid-456');
      expect(getByTestId('isAnonymous').props.children).toBe('false');
    });
  });

  it('sets up onAuthStateChange listener and cleans up', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockSignInAnonymously.mockResolvedValue({ data: { session: mockSession() } });

    const { unmount } = await render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    expect(mockOnAuthStateChange).toHaveBeenCalledTimes(1);

    await unmount();
    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  });
});

describe('AuthProvider captcha (#49)', () => {
  const ENV_KEY = 'EXPO_PUBLIC_TURNSTILE_SITE_KEY';

  afterEach(() => {
    delete process.env[ENV_KEY];
    resetCaptchaState();
  });

  it('signs in without a captcha token while no site key is configured', async () => {
    delete process.env[ENV_KEY];
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockSignInAnonymously.mockResolvedValue({ data: { session: mockSession() } });

    const { getByTestId } = await render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => expect(getByTestId('loading').props.children).toBe('false'));
    expect(mockSignInAnonymously).toHaveBeenCalledWith(undefined);
    expect(pendingCaptchaRequestId()).toBeNull();
  });

  it('passes the token the widget returns once a site key is configured', async () => {
    process.env[ENV_KEY] = 'site-key';
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mockSignInAnonymously.mockResolvedValue({ data: { session: mockSession() } });

    await render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    // The provider waits on the widget before signing in.
    await waitFor(() => expect(pendingCaptchaRequestId()).not.toBeNull());
    expect(mockSignInAnonymously).not.toHaveBeenCalled();

    deliverCaptchaToken(pendingCaptchaRequestId() as number, 'turnstile-token');

    await waitFor(() =>
      expect(mockSignInAnonymously).toHaveBeenCalledWith({ options: { captchaToken: 'turnstile-token' } }),
    );
  });
});
