import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ProfileScreen } from './profileScreen';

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

jest.mock('@/features/ui/uiStore', () => {
  const state = {
    colorScheme: 'system' as const,
    setColorScheme: jest.fn(),
    notificationsEnabled: false,
    setNotificationsEnabled: jest.fn(),
  };
  return {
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

    const { getByText } = render(<ProfileScreen />);
    expect(getByText('Guest account')).toBeTruthy();
  });

  it('renders user email for authenticated users', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', email: 'test@example.com', is_anonymous: false },
      isLoading: false,
      isAnonymous: false,
      session: null,
    });

    const { getByText } = render(<ProfileScreen />);
    expect(getByText('test@example.com')).toBeTruthy();
  });

  it('displays the exact disclaimer text', () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isLoading: false,
      isAnonymous: false,
      session: null,
    });

    const { getByText } = render(<ProfileScreen />);
    expect(
      getByText(
        'This app does not sell lottery tickets or facilitate gambling. It is a personal analytics and set management tool.',
      ),
    ).toBeTruthy();
  });

  it('displays app version', () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isLoading: false,
      isAnonymous: false,
      session: null,
    });

    const { getByText } = render(<ProfileScreen />);
    expect(getByText('Version 1.2.3')).toBeTruthy();
  });

  it('shows sign-in button for anonymous users and hides for authenticated', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'anon-1', is_anonymous: true },
      isLoading: false,
      isAnonymous: true,
      session: null,
    });

    const { getByLabelText, rerender, queryByLabelText } = render(<ProfileScreen />);
    expect(getByLabelText('Sign in to sync across devices')).toBeTruthy();

    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', email: 'test@example.com', is_anonymous: false },
      isLoading: false,
      isAnonymous: false,
      session: null,
    });

    rerender(<ProfileScreen />);
    expect(queryByLabelText('Sign in to sync across devices')).toBeNull();
  });

  it('shows "Offline mode" when auth fails completely', () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isLoading: false,
      isAnonymous: false,
      session: null,
    });

    const { getByText } = render(<ProfileScreen />);
    expect(getByText('Offline mode')).toBeTruthy();
  });

  it('shows loading state while auth resolves', () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isLoading: true,
      isAnonymous: false,
      session: null,
    });

    const { getByText, queryByText } = render(<ProfileScreen />);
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

    const { getByLabelText } = render(<ProfileScreen />);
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

    const { getByText } = render(<ProfileScreen />);
    expect(getByText('Sign Out')).toBeTruthy();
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
      const { getByLabelText } = render(<ProfileScreen />);
      expect(getByLabelText('Delete your account and all your data')).toBeTruthy();
    });

    it('shows the Delete Account action for guest (anonymous) users', () => {
      mockUseAuth.mockReturnValue({
        user: { id: 'anon-1', is_anonymous: true },
        isLoading: false,
        isAnonymous: true,
        session: null,
      });
      const { getByLabelText } = render(<ProfileScreen />);
      expect(getByLabelText('Delete your account and all your data')).toBeTruthy();
    });

    it('hides the Delete Account action when there is no session', () => {
      mockUseAuth.mockReturnValue({ user: null, isLoading: false, isAnonymous: false, session: null });
      const { queryByLabelText } = render(<ProfileScreen />);
      expect(queryByLabelText('Delete your account and all your data')).toBeNull();
    });

    it('asks for confirmation twice before deleting', () => {
      mockUseAuth.mockReturnValue(signedIn);
      const { getByLabelText } = render(<ProfileScreen />);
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
      const { getByLabelText } = render(<ProfileScreen />);
      fireEvent.press(getByLabelText('Delete your account and all your data'));
      pressButton(0, 'Cancel');
      expect(alertSpy).toHaveBeenCalledTimes(1);
      expect(mockInvoke).not.toHaveBeenCalled();
    });

    it('deletes the account, clears local data and signs out after both confirmations', async () => {
      mockUseAuth.mockReturnValue(signedIn);
      mockInvoke.mockResolvedValue({ data: { deleted: true }, error: null });
      const { getByLabelText } = render(<ProfileScreen />);
      fireEvent.press(getByLabelText('Delete your account and all your data'));
      pressButton(0, 'Continue');
      pressButton(1, 'Delete permanently');

      await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
      expect(mockInvoke).toHaveBeenCalledWith('deleteAccount', { method: 'POST' });
      expect(mockQueryClear).toHaveBeenCalled();
      expect(mockRemoveClient).toHaveBeenCalled();
      await waitFor(() =>
        expect(alertSpy.mock.calls.some((c) => c[0] === 'Account deleted')).toBe(true),
      );
    });

    it('shows an error and keeps local data when deletion fails', async () => {
      mockUseAuth.mockReturnValue(signedIn);
      mockInvoke.mockResolvedValue({ data: null, error: new Error('boom') });
      const { getByLabelText } = render(<ProfileScreen />);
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
