import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { SaveButton } from './saveButton';

jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return { Save: (props: any) => <View testID="save-icon" {...props} /> };
});

jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return {
    LinearGradient: ({ children, testID, ...props }: any) => (
      <View testID={testID} {...props}>{children}</View>
    ),
  };
});

describe('SaveButton', () => {
  it('renders with Save label by default', () => {
    const { getByText } = render(<SaveButton onSave={jest.fn()} />);
    expect(getByText('Save')).toBeTruthy();
  });

  it('calls onSave when pressed', () => {
    const onSave = jest.fn();
    const { getByRole } = render(<SaveButton onSave={onSave} />);
    fireEvent.press(getByRole('button'));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('is disabled when disabled prop is true', () => {
    const { getByLabelText } = render(
      <SaveButton onSave={jest.fn()} disabled />,
    );
    const btn = getByLabelText('Save');
    expect(btn.props.accessibilityState).toEqual({ disabled: true });
  });

  it('shows "Lock In Before Draw" on draw day', () => {
    const { getByText } = render(
      <SaveButton onSave={jest.fn()} isDrawDay />,
    );
    expect(getByText('Lock In Before Draw')).toBeTruthy();
  });

  it('renders gradient when isDrawDay and not disabled', () => {
    const { getByTestId } = render(
      <SaveButton onSave={jest.fn()} isDrawDay />,
    );
    expect(getByTestId('save-button-gradient')).toBeTruthy();
  });

  it('does not render gradient when isDrawDay but disabled', () => {
    const { queryByTestId } = render(
      <SaveButton onSave={jest.fn()} isDrawDay disabled />,
    );
    expect(queryByTestId('save-button-gradient')).toBeNull();
  });

  it('reverts to "Save" when not draw day', () => {
    const { getByText, queryByTestId } = render(
      <SaveButton onSave={jest.fn()} isDrawDay={false} />,
    );
    expect(getByText('Save')).toBeTruthy();
    expect(queryByTestId('save-button-gradient')).toBeNull();
  });
});
