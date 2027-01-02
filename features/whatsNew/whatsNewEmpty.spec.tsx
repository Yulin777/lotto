import React from 'react';
import { render } from '@testing-library/react-native';
import { WhatsNewScreen } from './whatsNewScreen';
import { useUIStore } from '@/features/ui/uiStore';
jest.mock('expo-constants', () => ({ expoConfig: { version: '1.0.0' } }));

jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));
jest.mock('@/lib/generated/changelogData', () => ({ changelogReleases: [] }));

describe('WhatsNewScreen with no releases', () => {
  it('still shows the build stamp', async () => {
    useUIStore.setState({ language: 'en' });
    const screen = await render(<WhatsNewScreen />);
    expect(screen.getByText('No release notes yet.')).toBeTruthy();
    expect(screen.getByTestId('whatsNew-build')).toBeTruthy();
    expect(screen.getByText(/Version \d+\.\d+\.\d+ · dev · dev/)).toBeTruthy();
  });
});
