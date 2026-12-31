import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { NumberCell } from './numberCell';
import { MAX_FONT_SCALE } from '@/lib/textScale';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium', Heavy: 'Heavy' },
}));

const Haptics = require('expo-haptics');

beforeEach(() => {
  jest.clearAllMocks();
});

describe('NumberCell', () => {
  it('renders the number value', () => {
    const { getByText } = render(<NumberCell value={17} />);
    expect(getByText('17')).toBeTruthy();
  });

  // At the 200% OS text size the fixed 37-cell grid clips, so the cell caps the
  // scale instead of growing without limit (#92).
  it('caps the OS font scale', () => {
    const { getByText } = render(<NumberCell value={7} />);

    expect(getByText('7').props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE);
    expect(MAX_FONT_SCALE).toBeLessThan(2);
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

  it('fires medium haptic on select and light on deselect', () => {
    const onPress = jest.fn();
    const { getByText, rerender } = render(
      <NumberCell value={3} onPress={onPress} />,
    );

    // Select — medium haptic
    fireEvent.press(getByText('3'));
    expect(Haptics.impactAsync).toHaveBeenCalledWith('Medium');

    // Rerender as selected, then press to deselect — light haptic
    jest.clearAllMocks();
    rerender(<NumberCell value={3} selected onPress={onPress} />);
    fireEvent.press(getByText('3'));
    expect(Haptics.impactAsync).toHaveBeenCalledWith('Light');
  });

  it('ignores press when disabled and not selected', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <NumberCell value={9} disabled onPress={onPress} />,
    );
    fireEvent.press(getByText('9'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('allows deselect when disabled but selected', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <NumberCell value={9} disabled selected onPress={onPress} />,
    );
    fireEvent.press(getByText('9'));
    expect(onPress).toHaveBeenCalledWith(9);
  });
});
