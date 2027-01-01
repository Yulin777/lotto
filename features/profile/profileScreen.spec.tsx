import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { Alert, Linking, Platform, StyleSheet } from 'react-native';
import { User as UserIcon } from 'lucide-react-native';

import { ProfileScreen } from './profileScreen';
import { unregisterPushNotifications } from '@/features/notifications';
import { en } from '@/locales/en';
import { he } from '@/locales/he';

// ProfileScreen's notification switch is a mutation now (#101), so the screen needs a
// query client like every other mutation host.
function withQueryClient(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } });
  return <QueryClientProvider client={client}>{ui}</QueryClientProvider>;
}


const mockUseAuth = jest.fn();
jest.mock('@/features/auth', () => ({
  useAuth: () => mockUseAuth(),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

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

let mockLanguage = 'en';
jest.mock('@/features/ui/uiStore', () => {
  const state = {
    get language() { return mockLanguage; },
    colorScheme: 'system' as const,
    setColorScheme: jest.fn(),
    notificationsEnabled: false,
    setNotificationsEnabled: jest.fn(),
  };
  return {
    ...jest.requireActual('@/features/ui/uiStore'),
    useUIStore: (selector?: (s: typeof state) => unknown) => (selector ? selector(state) : state),
  };
});

jest.mock('@/features/notifications', () => ({
  registerForPushNotifications: jest.fn(),
  unregisterPushNotifications: jest.fn(),
}));

jest.mock('expo-constants', () => ({
  expoConfig: { version: '1.2.3' },
}));

beforeEach(() => {
  jest.clearAllMocks();
});

describe('ProfileScreen', () => {
  it('renders "Guest account" for anonymous users', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'anon-1', is_anonymous: true },
      isLoading: false,
      isAnonymous: true,
      session: null,
    });

    const { getByText } = render(withQueryClient(<ProfileScreen />));
    expect(getByText('Guest account')).toBeTruthy();
  });

  it('renders user email for authenticated users', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', email: 'test@example.com', is_anonymous: false },
      isLoading: false,
      isAnonymous: false,
      session: null,
    });

    const { getByText } = render(withQueryClient(<ProfileScreen />));
    expect(getByText('test@example.com')).toBeTruthy();
  });

  describe('Google profile', () => {
    const photo = 'https://lh3.googleusercontent.com/a/photo';
    const originalOS = Platform.OS;

    afterEach(() => {
      Platform.OS = originalOS;
      mockLanguage = 'en';
    });

    const setUser = (user: Record<string, unknown> | null, overrides = {}) => {
      mockUseAuth.mockReturnValue({ user, isLoading: false, isAnonymous: false, session: null, ...overrides });
    };

    it('shows the Google name prominently with the email as a secondary line', () => {
      setUser({
        id: 'user-1',
        email: 'test@example.com',
        user_metadata: { full_name: 'Ivan Yulin', avatar_url: photo },
      });
      const view = render(withQueryClient(<ProfileScreen />));
      const name = view.getByText('Ivan Yulin');
      const email = view.getByText('test@example.com');
      expect(name.props.style.fontSize).toBeGreaterThan(email.props.style.fontSize);
      const image = view.getByTestId('profile-avatar');
      expect(image.props.source).toEqual({ uri: photo });
      expect(image.props.style.borderRadius).toBe(21);
      fireEvent(image, 'load');
      expect(view.UNSAFE_queryAllByType(UserIcon)).toHaveLength(0);
    });

    it('shows linked Google details in Hebrew with right-aligned web text', () => {
      Platform.OS = 'web';
      mockLanguage = 'he';
      setUser({
        id: 'linked-1',
        email: 'test@example.com',
        user_metadata: {},
        identities: [{ provider: 'google', identity_data: { name: 'איוון', picture: photo } }],
      });
      const view = render(withQueryClient(<ProfileScreen />));
      expect(view.getByText('איוון').props.style.textAlign).toBe('right');
      expect(view.getByText('test@example.com').props.style.textAlign).toBe('right');
      const image = view.UNSAFE_getByProps({ referrerPolicy: 'no-referrer' });
      expect(image.props.src).toBe(photo);
      expect(image.props.style.borderRadius).toBe('50%');
      fireEvent(image, 'error');
      expect(view.UNSAFE_queryAllByProps({ referrerPolicy: 'no-referrer' })).toHaveLength(0);
      expect(view.UNSAFE_queryAllByType(UserIcon)).toHaveLength(1);
    });

    it('falls back to the placeholder when the photo fails and retries for another account', () => {
      const first = {
        id: 'user-1',
        email: 'test@example.com',
        user_metadata: { avatar_url: photo },
      };
      setUser(first);
      const view = render(withQueryClient(<ProfileScreen />));
      expect(view.getAllByText('test@example.com')).toHaveLength(1);
      fireEvent(view.getByTestId('profile-avatar'), 'error', { nativeEvent: { error: 'failed' } });
      expect(view.queryByTestId('profile-avatar')).toBeNull();
      expect(view.UNSAFE_queryAllByType(UserIcon)).toHaveLength(1);

      setUser({ ...first, id: 'user-2', user_metadata: { avatar_url: photo + '2' } });
      view.rerender(withQueryClient(<ProfileScreen />));
      expect(view.getByTestId('profile-avatar').props.source).toEqual({ uri: photo + '2' });

      mockUseAuth.mockReturnValue({
        user: first,
        isLoading: false,
        isAnonymous: true,
        session: null,
      });
      view.rerender(withQueryClient(<ProfileScreen />));
      expect(view.queryByTestId('profile-avatar')).toBeNull();
      expect(view.UNSAFE_queryAllByType(UserIcon)).toHaveLength(1);
    });
  });

  it('displays the exact disclaimer text', () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isLoading: false,
      isAnonymous: false,
      session: null,
    });

    const { getByText } = render(withQueryClient(<ProfileScreen />));
    expect(
      getByText(
        'This app is not affiliated with, endorsed by or sponsored by Mifal HaPais. It does not sell lottery tickets. For entertainment only. 18+.',
      ),
    ).toBeTruthy();
  });

  describe('neutral legal disclaimer (#39)', () => {
    const guest = () =>
      mockUseAuth.mockReturnValue({ user: null, isLoading: false, isAnonymous: false, session: null });

    afterEach(() => {
      mockLanguage = 'en';
    });

    it('shows the Hebrew disclaimer with affiliation, entertainment and 18+', () => {
      guest();
      mockLanguage = 'he';
      const { getByText } = render(withQueryClient(<ProfileScreen />));
      expect(
        getByText(
          'האפליקציה אינה קשורה למפעל הפיס, אינה מאושרת על ידו ואינה בחסותו. היא אינה מוכרת כרטיסי לוטו. לבידור בלבד. 18+.',
        ),
      ).toBeTruthy();
    });

    it('does not say that past draws affect or do not affect odds', () => {
      for (const text of [en['profile.disclaimer'], he['profile.disclaimer']]) {
        expect(text).not.toMatch(/odds|predict|סיכוי|מנבא|מנבאות/i);
      }
    });

    it('links the published privacy policy', () => {
      guest();
      const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
      const { getByText } = render(withQueryClient(<ProfileScreen />));
      fireEvent.press(getByText('Privacy Policy'));
      expect(open).toHaveBeenCalledWith('https://lotto-legal.apps.grok.bot/privacy');
      open.mockRestore();
    });

    it('spaces the disclaimer box with flex gap', () => {
      guest();
      const { getByTestId } = render(withQueryClient(<ProfileScreen />));
      const style = StyleSheet.flatten(getByTestId('profile-disclaimer').props.style);
      expect(style.gap).toBe(8);
    });
  });

  it('displays app version', () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isLoading: false,
      isAnonymous: false,
      session: null,
    });

    const { getByText } = render(withQueryClient(<ProfileScreen />));
    expect(getByText('Version 1.2.3')).toBeTruthy();
  });

  it('shows sign-in button for anonymous users and hides for authenticated', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'anon-1', is_anonymous: true },
      isLoading: false,
      isAnonymous: true,
      session: null,
    });

    const { getByLabelText, rerender, queryByLabelText } = render(withQueryClient(<ProfileScreen />));
    expect(getByLabelText('Sign in to sync across devices')).toBeTruthy();

    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', email: 'test@example.com', is_anonymous: false },
      isLoading: false,
      isAnonymous: false,
      session: null,
    });

    rerender(withQueryClient(<ProfileScreen />));
    expect(queryByLabelText('Sign in to sync across devices')).toBeNull();
  });

  it('shows "Offline mode" when auth fails completely', () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isLoading: false,
      isAnonymous: false,
      session: null,
    });

    const { getByText } = render(withQueryClient(<ProfileScreen />));
    expect(getByText('Offline mode')).toBeTruthy();
  });

  it('shows loading state while auth resolves', () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isLoading: true,
      isAnonymous: false,
      session: null,
    });

    const { getByText, queryByText } = render(withQueryClient(<ProfileScreen />));
    expect(getByText('Loading...')).toBeTruthy();
    expect(queryByText('Guest account')).toBeNull();
  });

  it('shows sign in button for guest users that is not disabled', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'anon-1', is_anonymous: true },
      isLoading: false,
      isAnonymous: true,
      session: null,
    });

    const { getByLabelText } = render(withQueryClient(<ProfileScreen />));
    const signInButton = getByLabelText('Sign in to sync across devices');
    expect(signInButton).toBeTruthy();
    expect(signInButton.props.accessibilityState?.disabled).not.toBe(true);
  });

  it('shows sign out for authenticated users', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', email: 'test@example.com', is_anonymous: false },
      isLoading: false,
      isAnonymous: false,
      session: null,
    });

    const { getByText } = render(withQueryClient(<ProfileScreen />));
    expect(getByText('Sign Out')).toBeTruthy();
  });

  it('removes this device push token before signing out', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', email: 'test@example.com', is_anonymous: false },
      isLoading: false,
      isAnonymous: false,
      session: null,
    });
    const order: string[] = [];
    (unregisterPushNotifications as jest.Mock).mockImplementation(async () => {
      order.push('unregister');
    });
    mockSignOut.mockImplementation(async () => {
      order.push('signOut');
      return { error: null };
    });
    const alertSpy = jest.spyOn(Alert, 'alert');
    const { getAllByText } = render(withQueryClient(<ProfileScreen />));
    fireEvent.press(getAllByText('Sign Out')[0]);
    const calls = alertSpy.mock.calls;
    const buttons = (calls[calls.length - 1]?.[2] ?? []) as { text?: string; onPress?: () => void }[];
    const confirm = buttons.find((b) => b.text === 'Sign Out');
    await act(async () => {
      confirm?.onPress?.();
    });
    await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
    expect(order).toEqual(['unregister', 'signOut']);
  });

  describe('Delete Account', () => {
    const signedIn = {
      user: { id: 'user-1', email: 'test@example.com', is_anonymous: false },
      isLoading: false,
      isAnonymous: false,
      session: null,
    };

    type AlertButton = { text?: string; style?: string; onPress?: () => void };
    const alertSpy = jest.spyOn(Alert, 'alert');

    const pressButton = (callIndex: number, text: string) => {
      const buttons = (alertSpy.mock.calls[callIndex]?.[2] ?? []) as AlertButton[];
      const button = buttons.find((b) => b.text === text);
      if (!button) throw new Error('Button "' + text + '" not found in alert ' + callIndex);
      act(() => {
        button.onPress?.();
      });
    };

    beforeEach(() => {
      alertSpy.mockClear();
      mockSignOut.mockResolvedValue({ error: null });
    });

    it('shows the Delete Account action for signed-in users', () => {
      mockUseAuth.mockReturnValue(signedIn);
      const { getByLabelText } = render(withQueryClient(<ProfileScreen />));
      expect(getByLabelText('Delete your account and all your data')).toBeTruthy();
    });

    it('shows the Delete Account action for guest (anonymous) users', () => {
      mockUseAuth.mockReturnValue({
        user: { id: 'anon-1', is_anonymous: true },
        isLoading: false,
        isAnonymous: true,
        session: null,
      });
      const { getByLabelText } = render(withQueryClient(<ProfileScreen />));
      expect(getByLabelText('Delete your account and all your data')).toBeTruthy();
    });

    it('hides the Delete Account action when there is no session', () => {
      mockUseAuth.mockReturnValue({ user: null, isLoading: false, isAnonymous: false, session: null });
      const { queryByLabelText } = render(withQueryClient(<ProfileScreen />));
      expect(queryByLabelText('Delete your account and all your data')).toBeNull();
    });

    it('asks for confirmation twice before deleting', () => {
      mockUseAuth.mockReturnValue(signedIn);
      const { getByLabelText } = render(withQueryClient(<ProfileScreen />));
      fireEvent.press(getByLabelText('Delete your account and all your data'));

      expect(alertSpy).toHaveBeenCalledTimes(1);
      expect(alertSpy.mock.calls[0][0]).toBe('Delete Account');
      expect(mockInvoke).not.toHaveBeenCalled();

      pressButton(0, 'Continue');
      expect(alertSpy).toHaveBeenCalledTimes(2);
      expect(alertSpy.mock.calls[1][0]).toBe('Delete account permanently?');
      expect(mockInvoke).not.toHaveBeenCalled();
    });

    it('does not delete when the first confirmation is cancelled', () => {
      mockUseAuth.mockReturnValue(signedIn);
      const { getByLabelText } = render(withQueryClient(<ProfileScreen />));
      fireEvent.press(getByLabelText('Delete your account and all your data'));
      pressButton(0, 'Cancel');
      expect(alertSpy).toHaveBeenCalledTimes(1);
      expect(mockInvoke).not.toHaveBeenCalled();
    });

    it('deletes the account, clears local data and signs out after both confirmations', async () => {
      mockUseAuth.mockReturnValue(signedIn);
      mockInvoke.mockResolvedValue({ data: { deleted: true }, error: null });
      const { getByLabelText } = render(withQueryClient(<ProfileScreen />));
      fireEvent.press(getByLabelText('Delete your account and all your data'));
      pressButton(0, 'Continue');
      pressButton(1, 'Delete permanently');

      await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
      // Local scope on purpose: the account is already deleted, so a global
      // sign-out can only be rejected, and since supabase-js 2.119 a rejected
      // global sign-out leaves the local session in place (#270).
      expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
      expect(mockInvoke).toHaveBeenCalledWith('deleteAccount', { method: 'POST' });
      expect(mockQueryClear).toHaveBeenCalled();
      expect(mockRemoveClient).toHaveBeenCalled();
      await waitFor(() =>
        expect(alertSpy.mock.calls.some((c) => c[0] === 'Account deleted')).toBe(true),
      );
    });

    it('asks for a fresh sign-in when the server refuses a stale session', async () => {
      mockUseAuth.mockReturnValue(signedIn);
      const refusal = new Error('unauthorized');
      (refusal as unknown as { context: { json: () => Promise<{ reason: string }> } }).context = {
        json: async () => ({ reason: 'Fresh sign-in required' }),
      };
      mockInvoke.mockResolvedValue({ data: null, error: refusal });
      const { getByLabelText } = render(withQueryClient(<ProfileScreen />));
      fireEvent.press(getByLabelText('Delete your account and all your data'));
      pressButton(0, 'Continue');
      pressButton(1, 'Delete permanently');

      await waitFor(() =>
        expect(alertSpy.mock.calls.some((c) => c[0] === 'Sign in again to delete')).toBe(true),
      );
      expect(mockSignOut).not.toHaveBeenCalled();
    });

    it('shows an error and keeps local data when deletion fails', async () => {
      mockUseAuth.mockReturnValue(signedIn);
      mockInvoke.mockResolvedValue({ data: null, error: new Error('boom') });
      const { getByLabelText } = render(withQueryClient(<ProfileScreen />));
      fireEvent.press(getByLabelText('Delete your account and all your data'));
      pressButton(0, 'Continue');
      pressButton(1, 'Delete permanently');

      await waitFor(() =>
        expect(alertSpy.mock.calls.some((c) => c[1] === 'Could not delete your account. Please try again.')).toBe(true),
      );
      expect(mockSignOut).not.toHaveBeenCalled();
      expect(mockQueryClear).not.toHaveBeenCalled();
    });
  });
});
