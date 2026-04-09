import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { NumberCell } from './numberCell';

describe('NumberCell', () => {
  it('renders the number value', () => {
    const { getByText } = render(<NumberCell value={17} />);
    expect(getByText('17')).toBeTruthy();
  });

  it('has correct accessibility label when unselected', () => {
    const { getByLabelText } = render(<NumberCell value={5} />);
    expect(getByLabelText('Number 5')).toBeTruthy();
  });

  it('has correct accessibility label when selected', () => {
    const { getByLabelText } = render(<NumberCell value={5} selected />);
    expect(getByLabelText('Number 5, selected')).toBeTruthy();
  });

  it('calls onPress with the value when pressed', () => {
    const onPress = jest.fn();
    const { getByText } = render(<NumberCell value={12} onPress={onPress} />);
    fireEvent.press(getByText('12'));
    expect(onPress).toHaveBeenCalledWith(12);
  });

  it('does not crash when pressed without onPress handler', () => {
    const { getByText } = render(<NumberCell value={7} />);
    expect(() => fireEvent.press(getByText('7'))).not.toThrow();
  });
});
