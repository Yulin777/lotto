import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { DeleteConfirmSheet } from './deleteConfirmSheet';

describe('DeleteConfirmSheet', () => {
  it('renders heading and body text when visible', () => {
    const { getByText } = render(
      <DeleteConfirmSheet visible={true} onConfirm={jest.fn()} onCancel={jest.fn()} />,
    );
    expect(getByText('Delete this set?')).toBeTruthy();
    expect(getByText("This action cannot be undone.")).toBeTruthy();
  });

  it('calls onConfirm when Delete is pressed', () => {
    const onConfirm = jest.fn();
    const { getByText } = render(
      <DeleteConfirmSheet visible={true} onConfirm={onConfirm} onCancel={jest.fn()} />,
    );
    fireEvent.press(getByText('Delete'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('calls onCancel when Cancel is pressed', () => {
    const onCancel = jest.fn();
    const { getByText } = render(
      <DeleteConfirmSheet visible={true} onConfirm={jest.fn()} onCancel={onCancel} />,
    );
    fireEvent.press(getByText('Cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('calls onCancel when backdrop is pressed', () => {
    const onCancel = jest.fn();
    const { getByTestId } = render(
      <DeleteConfirmSheet visible={true} onConfirm={jest.fn()} onCancel={onCancel} />,
    );
    // The backdrop is the first Pressable child of the Modal
    const backdrop = getByTestId('delete-sheet-backdrop');
    fireEvent.press(backdrop);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
