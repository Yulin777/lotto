import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { QuickPickButton } from './quickPickButton';

jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return { Dices: (props: any) => <View testID="dices-icon" {...props} /> };
});

describe('QuickPickButton', () => {
  it('renders with Quick Pick label', () => {
    const { getByText } = render(<QuickPickButton onQuickPick={jest.fn()} />);
    expect(getByText('Quick Pick')).toBeTruthy();
  });

  it('calls onQuickPick when pressed', () => {
    const onQuickPick = jest.fn();
    const { getByRole } = render(<QuickPickButton onQuickPick={onQuickPick} />);
    fireEvent.press(getByRole('button'));
    expect(onQuickPick).toHaveBeenCalledTimes(1);
  });

  it('has correct accessibility label', () => {
    const { getByLabelText } = render(<QuickPickButton onQuickPick={jest.fn()} />);
    expect(getByLabelText('Quick Pick — generate random numbers')).toBeTruthy();
  });

  it('renders dice icon', () => {
    const { getByTestId } = render(<QuickPickButton onQuickPick={jest.fn()} />);
    expect(getByTestId('dices-icon')).toBeTruthy();
  });
});
