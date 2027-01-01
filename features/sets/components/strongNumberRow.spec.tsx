import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { StrongNumberRow } from './strongNumberRow';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium', Heavy: 'Heavy' },
}));

describe('StrongNumberRow', () => {
  it('renders 7 cells for strong numbers', async () => {
    const { getByLabelText } = await render(
      <StrongNumberRow selectedStrong={null} onSelectStrong={jest.fn()} />,
    );
    expect(getByLabelText('Number 1')).toBeTruthy();
    expect(getByLabelText('Number 7')).toBeTruthy();
  });

  it('marks the selected strong number', async () => {
    const { getByLabelText } = await render(
      <StrongNumberRow selectedStrong={3} onSelectStrong={jest.fn()} />,
    );
    expect(getByLabelText('Number 3, selected')).toBeTruthy();
    expect(getByLabelText('Number 1')).toBeTruthy(); // not selected
  });

  it('calls onSelectStrong when a cell is pressed', async () => {
    const onSelect = jest.fn();
    const { getByLabelText } = await render(
      <StrongNumberRow selectedStrong={null} onSelectStrong={onSelect} />,
    );
    await fireEvent.press(getByLabelText('Number 5'));
    expect(onSelect).toHaveBeenCalledWith(5);
  });

  it('displays "Strong Number" label', async () => {
    const { getByText } = await render(
      <StrongNumberRow selectedStrong={null} onSelectStrong={jest.fn()} />,
    );
    expect(getByText('Strong Number')).toBeTruthy();
  });
});
