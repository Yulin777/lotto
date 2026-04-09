import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { SignInScreen } from './signInScreen';

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      linkIdentity: jest.fn(),
      signInWithOAuth: jest.fn(),
    },
  },
}));

jest.mock('./authProvider', () => ({
  useAuth: () => ({ isAnonymous: true, user: null, isLoading: false, session: null }),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ dismiss: jest.fn(), canDismiss: () => true }),
}));

test('renders sign in buttons', () => {
  render(<SignInScreen />);
  expect(screen.getByLabelText('Sign in with Google')).toBeTruthy();
  expect(screen.getByText('Not now')).toBeTruthy();
});

test('shows error on failed sign in', async () => {
  const { supabase } = require('@/lib/supabase');
  supabase.auth.linkIdentity.mockResolvedValueOnce({
    error: { message: 'OAuth error' },
  });

  render(<SignInScreen />);
  fireEvent.press(screen.getByLabelText('Sign in with Google'));

  // Wait for async
  await new Promise((r) => setTimeout(r, 100));

  expect(screen.getByText('OAuth error')).toBeTruthy();
});
