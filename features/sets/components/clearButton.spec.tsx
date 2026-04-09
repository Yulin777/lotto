import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { ClearButton } from './clearButton';

describe('ClearButton', () => {
  it('renders Clear text', () => {
    const { getByText } = render(<ClearButton onClear={jest.fn()} disabled={false} />);
    expect(getByText('Clear')).toBeTruthy();
  });

  it('calls onClear when pressed', () => {
    const onClear = jest.fn();
    const { getByText } = render(<ClearButton onClear={onClear} disabled={false} />);
    fireEvent.press(getByText('Clear'));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('is disabled when disabled prop is true', () => {
    const onClear = jest.fn();
    const { getByRole } = render(<ClearButton onClear={onClear} disabled={true} />);
    const button = getByRole('button');
    expect(button.props.accessibilityState?.disabled).toBe(true);
  });
});
