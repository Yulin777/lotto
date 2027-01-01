import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { NumberGrid } from './numberGrid';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium', Heavy: 'Heavy' },
}));

describe('NumberGrid', () => {
  it('renders 37 number cells', async () => {
    const { getByLabelText } = await render(
      <NumberGrid selectedNumbers={[]} maxSelections={6} onToggleNumber={jest.fn()} />,
    );
    expect(getByLabelText('Number 1')).toBeTruthy();
    expect(getByLabelText('Number 37')).toBeTruthy();
  });

  it('marks selected numbers', async () => {
    const { getByLabelText } = await render(
      <NumberGrid selectedNumbers={[5, 12]} maxSelections={6} onToggleNumber={jest.fn()} />,
    );
    expect(getByLabelText('Number 5, selected')).toBeTruthy();
    expect(getByLabelText('Number 12, selected')).toBeTruthy();
    expect(getByLabelText('Number 1')).toBeTruthy(); // not selected
  });

  it('calls onToggleNumber when a cell is pressed', async () => {
    const onToggle = jest.fn();
    const { getByLabelText } = await render(
      <NumberGrid selectedNumbers={[]} maxSelections={6} onToggleNumber={onToggle} />,
    );
    await fireEvent.press(getByLabelText('Number 17'));
    expect(onToggle).toHaveBeenCalledWith(17);
  });
});
