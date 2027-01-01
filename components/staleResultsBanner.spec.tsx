import React from 'react';
import { render } from '@testing-library/react-native';
import { onlineManager } from '@tanstack/react-query';
import { useUIStore } from '@/features/ui/uiStore';
import { StaleResultsBanner } from './staleResultsBanner';

beforeEach(() => {
  useUIStore.setState({ language: 'en' });
  onlineManager.setOnline(true);
});

afterEach(() => {
  onlineManager.setOnline(true);
});

describe('StaleResultsBanner (#159)', () => {
  it('says the refresh failed and the results may be out of date', async () => {
    // Not "you are offline": isStale also covers a 500 or an expired session, and the app
    // does not check connectivity (review, #252).
    const { getByText, queryByText } = await render(<StaleResultsBanner />);
    expect(getByText("Couldn't refresh. Results may not be up to date.")).toBeTruthy();
    expect(queryByText(/offline/i)).toBeNull();
  });

  it('says the device is offline when connectivity says so (#254)', async () => {
    // Now that onlineManager follows NetInfo, the offline case is a claim the screen can
    // back up, so it stops hedging.
    onlineManager.setOnline(false);
    const { getByText, queryByText } = await render(<StaleResultsBanner />);
    expect(getByText('You are offline. Results may not be up to date.')).toBeTruthy();
    expect(queryByText("Couldn't refresh. Results may not be up to date.")).toBeNull();
  });

  it('is an alert, so a screen reader announces it rather than leaving it to be found', async () => {
    const { getByTestId } = await render(<StaleResultsBanner />);
    expect(getByTestId('stale-results-banner').props.accessibilityRole).toBe('alert');
  });

  it('translates', async () => {
    useUIStore.setState({ language: 'he' });
    const { getByText } = await render(<StaleResultsBanner />);
    expect(getByText(/הרענון נכשל/)).toBeTruthy();
  });
});
