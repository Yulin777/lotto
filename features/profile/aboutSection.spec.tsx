import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { AboutSection } from './aboutSection';
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.0.0' } }));

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: (...args: unknown[]) => mockPush(...args) }) }));

describe('AboutSection', () => {
  it('opens the What\'s new screen from Profile (#158)', async () => {
    const screen = await render(<AboutSection />);
    await fireEvent.press(screen.getByTestId('profile-whats-new'));
    expect(mockPush).toHaveBeenCalledWith('/modal/whatsNew');
  });

  it('shows the build stamp', async () => {
    const screen = await render(<AboutSection />);
    expect(screen.getByTestId('profile-build')).toBeTruthy();
    expect(screen.getByText(/\d+\.\d+\.\d+ · dev · dev/)).toBeTruthy();
  });

  it('still shows the legal disclaimer', async () => {
    const screen = await render(<AboutSection />);
    expect(screen.getByTestId('profile-disclaimer')).toBeTruthy();
  });
});
