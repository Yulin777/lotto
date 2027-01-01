import React from 'react';
import { render } from '@testing-library/react-native';
import { useUIStore } from '@/features/ui/uiStore';
import { StaleResultsBanner } from './staleResultsBanner';

beforeEach(() => {
  useUIStore.setState({ language: 'en' });
});

describe('StaleResultsBanner (#159)', () => {
  it('says the refresh failed and the results may be out of date', () => {
    // Not "you are offline": isStale also covers a 500 or an expired session, and the app
    // does not check connectivity (review, #252).
    const { getByText, queryByText } = render(<StaleResultsBanner />);
    expect(getByText("Couldn't refresh. Results may not be up to date.")).toBeTruthy();
    expect(queryByText(/offline/i)).toBeNull();
  });

  it('is an alert, so a screen reader announces it rather than leaving it to be found', () => {
    const { getByTestId } = render(<StaleResultsBanner />);
    expect(getByTestId('stale-results-banner').props.accessibilityRole).toBe('alert');
  });

  it('translates', () => {
    useUIStore.setState({ language: 'he' });
    const { getByText } = render(<StaleResultsBanner />);
    expect(getByText(/הרענון נכשל/)).toBeTruthy();
  });
});
