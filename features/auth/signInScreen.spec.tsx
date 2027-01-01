import React from 'react';
import { Platform } from 'react-native';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { SignInScreen, parseAuthCallbackParams } from './signInScreen';

const REDIRECT = 'exp://1tcuuaa-anonymous-8081.exp.direct/--/auth/callback';
const AUTH_URL = 'https://mkzrxovaigxuhtuuwros.supabase.co/auth/v1/authorize?provider=google';

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      linkIdentity: jest.fn(),
      signInWithOAuth: jest.fn(),
      exchangeCodeForSession: jest.fn(),
      setSession: jest.fn(),
      refreshSession: jest.fn(),
    },
  },
}));

const mockAuthState = { isAnonymous: true };
jest.mock('./authProvider', () => ({
  useAuth: () => ({
    isAnonymous: mockAuthState.isAnonymous,
    user: null,
    isLoading: false,
    session: null,
  }),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ dismiss: jest.fn(), canDismiss: () => true }),
}));

jest.mock('expo-linking', () => ({
  createURL: jest.fn(() => REDIRECT),
}));

jest.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: jest.fn(),
  openAuthSessionAsync: jest.fn(),
}));

const { supabase } = require('@/lib/supabase');
const WebBrowser = require('expo-web-browser');

const pressGoogle = async () => await fireEvent.press(screen.getByLabelText('Sign in with Google'));

beforeEach(() => {
  jest.clearAllMocks();
  mockAuthState.isAnonymous = true;
  supabase.auth.linkIdentity.mockResolvedValue({ data: { url: AUTH_URL }, error: null });
  supabase.auth.signInWithOAuth.mockResolvedValue({ data: { url: AUTH_URL }, error: null });
  supabase.auth.exchangeCodeForSession.mockResolvedValue({ data: {}, error: null });
  supabase.auth.setSession.mockResolvedValue({ data: {}, error: null });
  supabase.auth.refreshSession.mockResolvedValue({ data: {}, error: null });
});

test('renders sign in buttons', async () => {
  await render(<SignInScreen />);
  expect(screen.getByLabelText('Sign in with Google')).toBeTruthy();
  expect(screen.getByText('Not now')).toBeTruthy();
});

test('shows error on failed sign in', async () => {
  supabase.auth.linkIdentity.mockResolvedValueOnce({
    data: { url: null },
    error: { message: 'OAuth error' },
  });

  await render(<SignInScreen />);
  await pressGoogle();

  expect(await screen.findByText('OAuth error')).toBeTruthy();
});

test('anonymous user links identity via browser and exchanges PKCE code', async () => {
  WebBrowser.openAuthSessionAsync.mockResolvedValueOnce({
    type: 'success',
    url: REDIRECT + '?code=pkce-code-123',
  });

  await render(<SignInScreen />);
  await pressGoogle();

  await waitFor(() =>
    expect(supabase.auth.exchangeCodeForSession).toHaveBeenCalledWith('pkce-code-123')
  );
  expect(supabase.auth.linkIdentity).toHaveBeenCalledWith({
    provider: 'google',
    options: { redirectTo: REDIRECT, skipBrowserRedirect: true },
  });
  expect(supabase.auth.signInWithOAuth).not.toHaveBeenCalled();
  expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith(AUTH_URL, REDIRECT);
});

test('implicit callback with hash tokens is refused and never calls setSession', async () => {
  WebBrowser.openAuthSessionAsync.mockResolvedValueOnce({
    type: 'success',
    url: REDIRECT + '#access_token=at-1&refresh_token=rt-1&expires_in=3600&token_type=bearer',
  });

  await render(<SignInScreen />);
  await pressGoogle();

  expect(await screen.findByText('Sign-in failed. Please try again.')).toBeTruthy();
  expect(supabase.auth.setSession).not.toHaveBeenCalled();
  expect(supabase.auth.exchangeCodeForSession).not.toHaveBeenCalled();
});

test('PKCE callback with a code exchanges it for a session', async () => {
  supabase.auth.exchangeCodeForSession.mockResolvedValueOnce({ data: {}, error: null });
  WebBrowser.openAuthSessionAsync.mockResolvedValueOnce({
    type: 'success',
    url: REDIRECT + '?code=pkce-code-1',
  });

  await render(<SignInScreen />);
  await pressGoogle();

  await waitFor(() => expect(supabase.auth.exchangeCodeForSession).toHaveBeenCalledWith('pkce-code-1'));
  expect(supabase.auth.setSession).not.toHaveBeenCalled();
});

test('non-anonymous user signs in with OAuth', async () => {
  mockAuthState.isAnonymous = false;
  WebBrowser.openAuthSessionAsync.mockResolvedValueOnce({
    type: 'success',
    url: REDIRECT + '?code=code-2',
  });

  await render(<SignInScreen />);
  await pressGoogle();

  await waitFor(() => expect(supabase.auth.exchangeCodeForSession).toHaveBeenCalledWith('code-2'));
  expect(supabase.auth.signInWithOAuth).toHaveBeenCalledWith({
    provider: 'google',
    options: { redirectTo: REDIRECT, skipBrowserRedirect: true },
  });
  expect(supabase.auth.linkIdentity).not.toHaveBeenCalled();
});

test('OAuth error in callback URL surfaces error text', async () => {
  WebBrowser.openAuthSessionAsync.mockResolvedValueOnce({
    type: 'success',
    url: REDIRECT + '?error=access_denied&error_description=Something+went+wrong',
  });

  await render(<SignInScreen />);
  await pressGoogle();

  expect(await screen.findByText('Something went wrong')).toBeTruthy();
  expect(supabase.auth.exchangeCodeForSession).not.toHaveBeenCalled();
  expect(supabase.auth.setSession).not.toHaveBeenCalled();
});

test('returning user: identity already linked falls back to plain Google sign-in', async () => {
  WebBrowser.openAuthSessionAsync
    .mockResolvedValueOnce({
      type: 'success',
      url:
        REDIRECT +
        '?error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user',
    })
    .mockResolvedValueOnce({
      type: 'success',
      url: REDIRECT + '?code=code-3',
    });

  await render(<SignInScreen />);
  await pressGoogle();

  await waitFor(() => expect(supabase.auth.exchangeCodeForSession).toHaveBeenCalledWith('code-3'));
  expect(supabase.auth.setSession).not.toHaveBeenCalled();
  expect(supabase.auth.linkIdentity).toHaveBeenCalledTimes(1);
  expect(supabase.auth.signInWithOAuth).toHaveBeenCalledTimes(1);
  expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledTimes(2);
  expect(screen.queryByText('Identity is already linked to another user')).toBeNull();
});

test('returning user: fallback is attempted only once', async () => {
  const linked =
    REDIRECT +
    '?error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user';
  WebBrowser.openAuthSessionAsync
    .mockResolvedValueOnce({ type: 'success', url: linked })
    .mockResolvedValueOnce({ type: 'success', url: linked });

  await render(<SignInScreen />);
  await pressGoogle();

  expect(await screen.findByText('Identity is already linked to another user')).toBeTruthy();
  expect(supabase.auth.signInWithOAuth).toHaveBeenCalledTimes(1);
  expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledTimes(2);
});

test('user cancel clears loading without showing an error', async () => {
  WebBrowser.openAuthSessionAsync.mockResolvedValueOnce({ type: 'cancel' });

  await render(<SignInScreen />);
  await pressGoogle();

  await waitFor(() => expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalled());
  await waitFor(() =>
    expect(screen.getByLabelText('Sign in with Google').props.accessibilityState?.disabled).toBeFalsy()
  );
  expect(screen.queryByText(/wrong|error|cancel/i)).toBeNull();
  expect(supabase.auth.exchangeCodeForSession).not.toHaveBeenCalled();
  expect(supabase.auth.setSession).not.toHaveBeenCalled();
});

test('linkIdentity error (manual linking disabled) surfaces error text', async () => {
  supabase.auth.linkIdentity.mockResolvedValueOnce({
    data: { url: null },
    error: { message: 'Manual linking is disabled' },
  });

  await render(<SignInScreen />);
  await pressGoogle();

  expect(await screen.findByText('Manual linking is disabled')).toBeTruthy();
  expect(WebBrowser.openAuthSessionAsync).not.toHaveBeenCalled();
});

test('missing OAuth URL shows a clear error', async () => {
  supabase.auth.linkIdentity.mockResolvedValueOnce({ data: { url: null }, error: null });

  await render(<SignInScreen />);
  await pressGoogle();

  expect(await screen.findByText('Could not start sign-in. Please try again.')).toBeTruthy();
});

test('callback without tokens or code falls back to refreshSession', async () => {
  WebBrowser.openAuthSessionAsync.mockResolvedValueOnce({ type: 'success', url: REDIRECT });

  await render(<SignInScreen />);
  await pressGoogle();

  await waitFor(() => expect(supabase.auth.refreshSession).toHaveBeenCalled());
});

test('parseAuthCallbackParams reads query and hash params', () => {
  expect(parseAuthCallbackParams('lotto://auth/callback?code=a%20b#access_token=x')).toEqual({
    code: 'a b',
    access_token: 'x',
  });
});

describe('web full-page redirect', () => {
  const originalOS = Platform.OS;
  const assign = jest.fn();

  beforeEach(() => {
    Platform.OS = 'web';
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { origin: 'https://lotto.apps.grok.bot', assign },
    });
  });

  afterEach(() => {
    Platform.OS = originalOS;
  });

  test('anonymous user links identity and redirects the whole page to Google', async () => {
    await render(<SignInScreen />);
    await pressGoogle();

    await waitFor(() => expect(assign).toHaveBeenCalledWith(AUTH_URL));
    expect(supabase.auth.linkIdentity).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'https://lotto.apps.grok.bot/auth/callback', skipBrowserRedirect: true },
    });
    expect(WebBrowser.openAuthSessionAsync).not.toHaveBeenCalled();
  });

  test('web error from linkIdentity is shown and no redirect happens', async () => {
    supabase.auth.linkIdentity.mockResolvedValueOnce({
      data: { url: null },
      error: { message: 'Manual linking is disabled' },
    });

    await render(<SignInScreen />);
    await pressGoogle();

    expect(await screen.findByText('Manual linking is disabled')).toBeTruthy();
    expect(assign).not.toHaveBeenCalled();
  });
});
