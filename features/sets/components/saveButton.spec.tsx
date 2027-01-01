import React from 'react';
import { StyleSheet } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import { SaveButton } from './saveButton';
import { lightColors } from '@/lib/theme';

jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return { Check: (props: any) => <View testID="check-icon" {...props} /> };
});

describe('SaveButton', () => {
  it('renders with Save Set label by default', async () => {
    const { getByText } = await render(<SaveButton onSave={jest.fn()} />);
    expect(getByText('Save Set')).toBeTruthy();
  });

  it('calls onSave when pressed', async () => {
    const onSave = jest.fn();
    const { getByRole } = await render(<SaveButton onSave={onSave} />);
    await fireEvent.press(getByRole('button'));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('is disabled when disabled prop is true', async () => {
    const { getByLabelText } = await render(
      <SaveButton onSave={jest.fn()} disabled />,
    );
    const btn = getByLabelText('Save Set');
    expect(btn.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('shows "Lock In Before Draw" on draw day', async () => {
    const { getByText } = await render(
      <SaveButton onSave={jest.fn()} isDrawDay />,
    );
    expect(getByText('Lock In Before Draw')).toBeTruthy();
  });

  it('uses accent background when isDrawDay and not disabled', async () => {
    const { getByRole } = await render(
      <SaveButton onSave={jest.fn()} isDrawDay />,
    );
    const btn = getByRole('button');
    const inner = btn.children[0] as unknown as { props: { style: any } };
    expect(StyleSheet.flatten(inner.props.style)).toEqual(
      expect.objectContaining({ backgroundColor: lightColors.accent }),
    );
  });

  it('uses muted surface background when isDrawDay and disabled', async () => {
    const { getByRole } = await render(
      <SaveButton onSave={jest.fn()} isDrawDay disabled />,
    );
    const btn = getByRole('button');
    const inner = btn.children[0] as unknown as { props: { style: any } };
    expect(StyleSheet.flatten(inner.props.style)).toEqual(
      expect.objectContaining({ backgroundColor: lightColors.surfaceSecondary }),
    );
  });

  it('reverts to "Save Set" when not draw day', async () => {
    const { getByText } = await render(
      <SaveButton onSave={jest.fn()} isDrawDay={false} />,
    );
    expect(getByText('Save Set')).toBeTruthy();
  });
});
