import React from 'react';
import { Platform } from 'react-native';
import { render, screen, waitFor, act } from '@testing-library/react-native';
import { ThemeProvider } from '@/design-system';
import AuthCallbackScreen from './callback';

// The error state's action is the DS Button, which reads its colours from the
// provider the app mounts above every route (#322).
const renderScreen = () =>
  render(
    <ThemeProvider mode="light" onModeChange={jest.fn()}>
      <AuthCallbackScreen />
    </ThemeProvider>,
  );

const ORIGIN = 'https://lotto.apps.grok.bot';
const LINKED_ERROR =
  'error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user';
const GOOGLE_URL = 'https://mkzrxovaigxuhtuuwros.supabase.co/auth/v1/authorize?provider=google';

const mockReplace = jest.fn();
const mockSetParams = jest.fn();
const mockRouter = { replace: mockReplace, setParams: mockSetParams };
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));

// Mirrors expo-linking's useURL(): null on first render, then the initial URL.
let mockUrlListener: ((url: string | null) => void) | null = null;
jest.mock('expo-linking', () => {
  const React = require('react');
  return {
    useURL: () => {
      const [url, setUrl] = React.useState(null);
      React.useEffect(() => {
        mockUrlListener = setUrl;
        Promise.resolve().then(() => setUrl(globalThis.window.location.href));
      }, []);
      return url;
    },
    getLinkingURL: () => null,
    getInitialURL: async () => globalThis.window.location.href,
    createURL: (p: string) => 'lotto://' + p,
  };
});
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn(), maybeCompleteAuthSession: jest.fn() }));

let mockSession: any = { user: { is_anonymous: true } };
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithOAuth: jest.fn(),
      exchangeCodeForSession: jest.fn(),
      setSession: jest.fn(),
      getSession: jest.fn(async () => ({ data: { session: mockSession } })),
      onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe: jest.fn() } } })),
    },
  },
}));
const { supabase } = require('@/lib/supabase');

const store = new Map<string, string>();
Object.defineProperty(globalThis, 'sessionStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  },
});
const assign = jest.fn();
const replaceState = jest.fn();
Object.defineProperty(globalThis, 'history', { configurable: true, value: { replaceState, state: { router: 'kept' } } });
function setLocation(pathAndQuery: string) {
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: {
      origin: ORIGIN,
      href: ORIGIN + pathAndQuery,
      pathname: pathAndQuery.split(/[?#]/)[0],
      search: pathAndQuery.includes('?') ? '?' + pathAndQuery.split('?')[1].split('#')[0] : '',
      hash: pathAndQuery.includes('#') ? '#' + pathAndQuery.split('#')[1] : '',
      assign,
    },
  });
}

// The scrub must actually move the address bar, or a callback that scrubbed
// before reading its params would leave location untouched and every test below
// would still pass (#270 review). With this wired, the exchange assertion in the
// ?code= test becomes an ordering guard: scrub first and the code is gone.
replaceState.mockImplementation((_state: unknown, _title: string, path: string) => setLocation(path));

const originalOS = Platform.OS;
beforeEach(() => {
  jest.clearAllMocks();
  Platform.OS = 'web';
  sessionStorage.clear();
  mockSession = { user: { is_anonymous: true } };
  mockParams = {};
  supabase.auth.signInWithOAuth.mockImplementation(
    () => new Promise((res) => setTimeout(() => res({ data: { url: GOOGLE_URL }, error: null }), 20))
  );
  supabase.auth.exchangeCodeForSession.mockImplementation(async () => {
    mockSession = { user: { is_anonymous: false } };
    return { data: {}, error: null };
  });
  supabase.auth.setSession.mockImplementation(async () => {
    mockSession = { user: { is_anonymous: false } };
    return { data: {}, error: null };
  });
});
afterEach(async () => {
  // Let the screen's deferred work settle while the environment is still whole;
  // otherwise a late callback touches Platform after the mocks are torn down.
  await new Promise((resolve) => setTimeout(resolve, 300));
  Platform.OS = originalOS;
});

test.each([
  ['query', `/auth/callback?${LINKED_ERROR}`],
  ['hash', `/auth/callback#error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user`],
])('web: identity already linked in the %s starts plain Google sign-in', async (_where, path) => {
  setLocation(path);
  await renderScreen();

  await waitFor(() => expect(assign).toHaveBeenCalledWith(GOOGLE_URL));
  expect(supabase.auth.signInWithOAuth).toHaveBeenCalledWith({
    provider: 'google',
    options: { redirectTo: ORIGIN + '/auth/callback', skipBrowserRedirect: true },
  });
  expect(screen.queryByText('Identity is already linked to another user')).toBeNull();
  expect(sessionStorage.getItem('lotto.oauth.existingAccountFallback')).toBe('1');
});

test('web: a callback carrying only error_code shows a translated message, not the machine string', async () => {
  // The refactor nearly shipped this: `error_code` alone used to fall through to
  // the raw code in the app's own error styling (#67 review).
  sessionStorage.setItem('lotto.oauth.existingAccountFallback', '1');
  setLocation('/auth/callback?error_code=identity_already_exists');
  await renderScreen();

  await waitFor(() => expect(screen.getAllByText('Sign-in failed. Please try again.').length).toBeGreaterThan(0));
  expect(screen.queryByText('identity_already_exists')).toBeNull();
  // The way out is the DS button, with the DS accessible name (#322).
  expect(screen.getByRole('button', { name: 'Go to home screen' })).toBeTruthy();
});

test('web: returning from the fallback with a code signs in and opens Profile', async () => {
  sessionStorage.setItem('lotto.oauth.existingAccountFallback', '1');
  setLocation('/auth/callback?code=abc');
  await renderScreen();

  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(tabs)/profile'));
  expect(supabase.auth.exchangeCodeForSession).toHaveBeenCalledWith('abc');
  expect(sessionStorage.getItem('lotto.oauth.existingAccountFallback')).toBeNull();
});

test('web: fallback error coming back a second time is shown, no loop', async () => {
  sessionStorage.setItem('lotto.oauth.existingAccountFallback', '1');
  setLocation(`/auth/callback?${LINKED_ERROR}`);
  await renderScreen();

  expect(await screen.findByText('Identity is already linked to another user')).toBeTruthy();
  expect(supabase.auth.signInWithOAuth).not.toHaveBeenCalled();
  expect(assign).not.toHaveBeenCalled();
});

test('web: a later linking URL update does not restart the callback', async () => {
  setLocation('/auth/callback?code=abc');
  await renderScreen();
  await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  const calls = mockReplace.mock.calls.length;
  await act(async () => {
    mockUrlListener?.(ORIGIN + '/somewhere-else');
  });
  await new Promise((r) => setTimeout(r, 100));
  expect(mockReplace.mock.calls.length).toBe(calls);
});

test('web: implicit-flow tokens in the callback are refused, never setSession', async () => {
  setLocation('/auth/callback#access_token=attacker-at&refresh_token=attacker-rt');
  await renderScreen();

  expect((await screen.findAllByText('Sign-in failed. Please try again.')).length).toBeGreaterThan(0);
  expect(supabase.auth.setSession).not.toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
});

test('web: the scrub keeps a sub-path deployment inside the app (#109)', async () => {
  setLocation('/lotto/auth/callback?error=access_denied&error_description=Nope&code=leftover');
  await renderScreen();

  expect(await screen.findByText('Nope')).toBeTruthy();
  expect(replaceState).toHaveBeenCalledWith({ router: 'kept' }, '', '/lotto/auth/callback');
});

test('web: a successful callback leaves the destination to the router (#109)', async () => {
  setLocation('/lotto/auth/callback?code=good-code');
  supabase.auth.exchangeCodeForSession.mockImplementation(async () => {
    mockSession = { user: { is_anonymous: false } };
    return { data: {}, error: null };
  });
  await renderScreen();

  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(tabs)/profile'));
  // The scrub is the security point: assert it ran with the current path, not
  // only that some other destination was not used (#109).
  expect(replaceState).toHaveBeenCalledWith({ router: 'kept' }, '', '/lotto/auth/callback');
});

test('web: the router holds no callback params after the scrub, so its sync cannot restore them (#289)', async () => {
  setLocation('/auth/callback?code=abc123&state=st-1');
  mockParams = { code: 'abc123', state: 'st-1' };
  await renderScreen();
  await waitFor(() => expect(mockSetParams).toHaveBeenCalled());
  // Every param the router parsed is cleared: with its location matching the
  // scrubbed URL there is nothing for a later history sync to write back.
  expect(mockSetParams).toHaveBeenCalledWith({ code: undefined, state: undefined });
});

test('web: params that arrive after the first pass are still cleared (#289 review)', async () => {
  setLocation('/auth/callback?code=late');
  mockParams = {};
  const view = await renderScreen();
  await new Promise((resolve) => setTimeout(resolve, 20));
  // First pass found nothing to clear; it must not be recorded as done.
  expect(mockSetParams).not.toHaveBeenCalled();
  mockParams = { code: 'late' };
  await view.rerender(
    <ThemeProvider mode="light" onModeChange={jest.fn()}>
      <AuthCallbackScreen />
    </ThemeProvider>,
  );
  await waitFor(() => expect(mockSetParams).toHaveBeenCalledWith({ code: undefined }));
});

test('native: the router params are left alone, there is no address bar to clean', async () => {
  Platform.OS = 'ios';
  setLocation('/auth/callback?code=abc123');
  mockParams = { code: 'abc123' };
  await renderScreen();
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(mockSetParams).not.toHaveBeenCalled();
  expect(replaceState).not.toHaveBeenCalled();
});

test('web: a failed callback scrubs code and tokens from the address bar', async () => {
  setLocation(`/auth/callback?error=access_denied&error_description=Nope&code=leftover`);
  await renderScreen();

  expect(await screen.findByText('Nope')).toBeTruthy();
  expect(replaceState).toHaveBeenCalledWith({ router: 'kept' }, '', '/auth/callback');
});
