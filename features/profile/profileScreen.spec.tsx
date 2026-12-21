import React from 'react';
import { render } from '@testing-library/react-native';
import { ProfileScreen } from './profileScreen';

const mockUseAuth = jest.fn();
jest.mock('@/features/auth', () => ({
  useAuth: () => mockUseAuth(),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock('@/lib/supabase', () => ({
  supabase: { auth: { signOut: jest.fn() } },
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
});
