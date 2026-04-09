import React from 'react';
import { render } from '@testing-library/react-native';
import { PulsingPlaceholder } from './pulsingPlaceholder';

describe('PulsingPlaceholder', () => {
  it('renders 7 placeholder circles and "Results coming soon" text', () => {
    const { getByTestId, getByText, getAllByText } = render(<PulsingPlaceholder />);

    expect(getByTestId('pulsing-placeholder')).toBeTruthy();
    expect(getAllByText('?').length).toBe(7);
    expect(getByText('Results coming soon')).toBeTruthy();
  });

  it('renders with animated wrapper when reduce motion is disabled', () => {
    // Global mock has useReducedMotion returning false (animation path)
    const { getByTestId, getAllByText, getByText } = render(<PulsingPlaceholder />);

    expect(getByTestId('pulsing-placeholder')).toBeTruthy();
    expect(getAllByText('?').length).toBe(7);
    expect(getByText('Results coming soon')).toBeTruthy();
  });

  it('accepts custom testID', () => {
    const { getByTestId } = render(<PulsingPlaceholder testID="custom-pulse" />);
    expect(getByTestId('custom-pulse')).toBeTruthy();
  });

});
