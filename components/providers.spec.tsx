import React from 'react';
import { Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { Providers } from './providers';

const mockUnsubscribe = jest.fn();
const mockSubscribe = jest.fn(() => mockUnsubscribe);

jest.mock('@/lib/connectivity', () => ({
  subscribeToConnectivity: () => mockSubscribe(),
}));

jest.mock('@/features/auth', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('@/features/auth/captchaGate', () => ({ CaptchaGate: () => null }));

describe('Providers connectivity wiring (#254)', () => {
  beforeEach(() => {
    mockSubscribe.mockClear();
    mockUnsubscribe.mockClear();
  });

  it('subscribes react-query to NetInfo at the app root', async () => {
    const { getByText } = await render(
      <Providers>
        <Text>app</Text>
      </Providers>,
    );
    expect(getByText('app')).toBeTruthy();
    expect(mockSubscribe).toHaveBeenCalledTimes(1);
  });

  it('unsubscribes on unmount', async () => {
    const { unmount } = await render(
      <Providers>
        <Text>app</Text>
      </Providers>,
    );
    await unmount();
    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  });
});
