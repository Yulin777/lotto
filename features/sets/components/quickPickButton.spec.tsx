import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { QuickPickButton } from './quickPickButton';

jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return { Dices: (props: any) => <View testID="dices-icon" {...props} /> };
});

describe('QuickPickButton', () => {
  it('renders with Quick Pick label', async () => {
    const { getByText } = await render(<QuickPickButton onQuickPick={jest.fn()} />);
    expect(getByText('Quick Pick')).toBeTruthy();
  });

  it('calls onQuickPick when pressed', async () => {
    const onQuickPick = jest.fn();
    const { getByRole } = await render(<QuickPickButton onQuickPick={onQuickPick} />);
    await fireEvent.press(getByRole('button'));
    expect(onQuickPick).toHaveBeenCalledTimes(1);
  });

  it('has correct accessibility label', async () => {
    const { getByLabelText } = await render(<QuickPickButton onQuickPick={jest.fn()} />);
    expect(getByLabelText('Quick Pick — generate random numbers')).toBeTruthy();
  });

  it('renders dice icon', async () => {
    const { getByTestId } = await render(<QuickPickButton onQuickPick={jest.fn()} />);
    expect(getByTestId('dices-icon')).toBeTruthy();
  });
});
