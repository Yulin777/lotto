import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { SetSizePicker } from './setSizePicker';

describe('SetSizePicker', () => {
  it('renders all four size options', () => {
    const { getByText } = render(
      <SetSizePicker value={6} onChange={jest.fn()} />,
    );
    expect(getByText('6')).toBeTruthy();
    expect(getByText('8')).toBeTruthy();
    expect(getByText('10')).toBeTruthy();
    expect(getByText('12')).toBeTruthy();
  });

  it('calls onChange with tapped size', () => {
    const onChange = jest.fn();
    const { getByText } = render(
      <SetSizePicker value={6} onChange={onChange} />,
    );
    fireEvent.press(getByText('10'));
    expect(onChange).toHaveBeenCalledWith(10);
  });

  it('marks the active pill as checked', () => {
    const { getByLabelText } = render(
      <SetSizePicker value={8} onChange={jest.fn()} />,
    );
    const active = getByLabelText('Set size 8');
    expect(active.props.accessibilityState).toEqual({ checked: true });

    const inactive = getByLabelText('Set size 6');
    expect(inactive.props.accessibilityState).toEqual({ checked: false });
  });
});
