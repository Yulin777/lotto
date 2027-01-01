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
  it('renders the number value', async () => {
    const { getByText } = await render(<NumberCell value={17} />);
    expect(getByText('17')).toBeTruthy();
  });

  // At the 200% OS text size the fixed 37-cell grid clips, so the cell caps the
  // scale instead of growing without limit (#92).
  it('caps the OS font scale', async () => {
    const { getByText } = await render(<NumberCell value={7} />);

    expect(getByText('7').props.maxFontSizeMultiplier).toBe(MAX_FONT_SCALE);
    expect(MAX_FONT_SCALE).toBeLessThan(2);
  });

  it('has correct accessibility label when unselected', async () => {
    const { getByLabelText } = await render(<NumberCell value={5} />);
    expect(getByLabelText('Number 5')).toBeTruthy();
  });

  it('has correct accessibility label when selected', async () => {
    const { getByLabelText } = await render(<NumberCell value={5} selected />);
    expect(getByLabelText('Number 5, selected')).toBeTruthy();
  });

  it('calls onPress with the value when pressed', async () => {
    const onPress = jest.fn();
    const { getByText } = await render(<NumberCell value={12} onPress={onPress} />);
    await fireEvent.press(getByText('12'));
    expect(onPress).toHaveBeenCalledWith(12);
  });

  it('does not crash when pressed without onPress handler', async () => {
    const { getByText } = await render(<NumberCell value={7} />);
    await expect(async () => {
      await fireEvent.press(getByText('7'));
    }).resolves.not.toThrow();
  });

  it('fires medium haptic on select and light on deselect', async () => {
    const onPress = jest.fn();
    const { getByText, rerender } = await render(
      <NumberCell value={3} onPress={onPress} />,
    );

    // Select — medium haptic
    await fireEvent.press(getByText('3'));
    expect(Haptics.impactAsync).toHaveBeenCalledWith('Medium');

    // Rerender as selected, then press to deselect — light haptic
    jest.clearAllMocks();
    await rerender(<NumberCell value={3} selected onPress={onPress} />);
    await fireEvent.press(getByText('3'));
    expect(Haptics.impactAsync).toHaveBeenCalledWith('Light');
  });

  it('ignores press when disabled and not selected', async () => {
    const onPress = jest.fn();
    const { getByText } = await render(
      <NumberCell value={9} disabled onPress={onPress} />,
    );
    await fireEvent.press(getByText('9'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('allows deselect when disabled but selected', async () => {
    const onPress = jest.fn();
    const { getByText } = await render(
      <NumberCell value={9} disabled selected onPress={onPress} />,
    );
    await fireEvent.press(getByText('9'));
    expect(onPress).toHaveBeenCalledWith(9);
  });
});
