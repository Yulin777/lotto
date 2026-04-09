import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { NumberGrid } from './numberGrid';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium', Heavy: 'Heavy' },
}));

describe('NumberGrid', () => {
  it('renders 37 number cells', () => {
    const { getByLabelText } = render(
      <NumberGrid selectedNumbers={[]} maxSelections={6} onToggleNumber={jest.fn()} />,
    );
    expect(getByLabelText('Number 1')).toBeTruthy();
    expect(getByLabelText('Number 37')).toBeTruthy();
  });

  it('marks selected numbers', () => {
    const { getByLabelText } = render(
      <NumberGrid selectedNumbers={[5, 12]} maxSelections={6} onToggleNumber={jest.fn()} />,
    );
    expect(getByLabelText('Number 5, selected')).toBeTruthy();
    expect(getByLabelText('Number 12, selected')).toBeTruthy();
    expect(getByLabelText('Number 1')).toBeTruthy(); // not selected
  });

  it('calls onToggleNumber when a cell is pressed', () => {
    const onToggle = jest.fn();
    const { getByLabelText } = render(
      <NumberGrid selectedNumbers={[]} maxSelections={6} onToggleNumber={onToggle} />,
    );
    fireEvent.press(getByLabelText('Number 17'));
    expect(onToggle).toHaveBeenCalledWith(17);
  });
});
