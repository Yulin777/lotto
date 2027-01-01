import React from 'react';
import { render } from '@testing-library/react-native';
import { useUIStore } from '@/features/ui/uiStore';
import { OfflineBanner } from './offlineBanner';

beforeEach(() => {
  useUIStore.setState({ language: 'en' });
});

describe('OfflineBanner (#159)', () => {
  it('says the results may be out of date', () => {
    const { getByText } = render(<OfflineBanner />);
    expect(getByText('You are offline. Results may not be up to date.')).toBeTruthy();
  });

  it('is an alert, so a screen reader announces it rather than leaving it to be found', () => {
    const { getByTestId } = render(<OfflineBanner />);
    expect(getByTestId('offline-banner').props.accessibilityRole).toBe('alert');
  });

  it('translates', () => {
    useUIStore.setState({ language: 'he' });
    const { getByText } = render(<OfflineBanner />);
    expect(getByText(/אין חיבור/)).toBeTruthy();
  });
});
