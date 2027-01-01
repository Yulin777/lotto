import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, lightColors } from '@/design-system';
import { DeleteConfirmSheet } from './deleteConfirmSheet';

// The DS Sheet reads the strict DS ThemeProvider (app root provides
// it); bare renders no longer fall back through the lib/theme shim.
function renderSheet(ui: React.ReactElement, mode: 'light' | 'dark' = 'light') {
  return render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()}>
      {ui}
    </ThemeProvider>,
  );
}
const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;

describe('DeleteConfirmSheet', () => {
  // Sheet subscribes to reduced-motion on mount; keep the read
  // pending (flag unknown = no animation) so this suite stays
  // act()-warning-free (DS-7 review).
  beforeEach(() => {
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockImplementation(() => new Promise<boolean>(() => {}));
    jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockImplementation(() => ({ remove: jest.fn() }) as never);
  });
  afterEach(() => jest.restoreAllMocks());

  it('renders heading and body text when visible', () => {
    const { getByText } = renderSheet(
      <DeleteConfirmSheet visible={true} onConfirm={jest.fn()} onCancel={jest.fn()} />,
    );
    expect(getByText('Delete this set?')).toBeTruthy();
    expect(getByText("This action cannot be undone.")).toBeTruthy();
  });

  it('runs on the DS Sheet shell with pre-migration parity values (DS-7)', () => {
    const { getByTestId } = renderSheet(
      <DeleteConfirmSheet visible={true} onConfirm={jest.fn()} onCancel={jest.fn()} />,
    );
    const backdrop = flat(getByTestId('delete-sheet-backdrop'));
    expect(backdrop.backgroundColor).toBe(lightColors.overlay);
    expect(backdrop.justifyContent).toBe('flex-end');
    const shell = flat(getByTestId('delete-sheet'));
    expect(shell.backgroundColor).toBe(lightColors.surface);
    expect(shell.borderTopStartRadius).toBe(20);
    expect(shell.borderTopEndRadius).toBe(20);
    expect(shell.borderTopWidth).toBe(1);
    expect(shell.borderColor).toBe(lightColors.border);
    expect(getByTestId('delete-sheet').props.accessibilityViewIsModal).toBe(true);
    expect(getByTestId('delete-sheet').props.accessibilityLabel).toBe('Delete this set?');
    // Content padding is the exact pre-migration 20/22/34.
    const content = flat(getByTestId('delete-sheet-content'));
    expect(content.paddingHorizontal).toBe(20);
    expect(content.paddingTop).toBe(22);
    expect(content.paddingBottom).toBe(34);
  });

  it('dark shell parity: dark overlay/surface/border, same geometry', () => {
    const { getByTestId } = renderSheet(
      <DeleteConfirmSheet visible={true} onConfirm={jest.fn()} onCancel={jest.fn()} />,
      'dark',
    );
    expect(flat(getByTestId('delete-sheet-backdrop')).backgroundColor).toBe(darkColors.overlay);
    const shell = flat(getByTestId('delete-sheet'));
    expect(shell.backgroundColor).toBe(darkColors.surface);
    expect(shell.borderColor).toBe(darkColors.border);
    expect(shell.borderTopStartRadius).toBe(20);
    const content = flat(getByTestId('delete-sheet-content'));
    expect(content.paddingHorizontal).toBe(20);
    expect(content.paddingTop).toBe(22);
    expect(content.paddingBottom).toBe(34);
  });

  it('calls onConfirm when Delete is pressed', () => {
    const onConfirm = jest.fn();
    const { getByText } = renderSheet(
      <DeleteConfirmSheet visible={true} onConfirm={onConfirm} onCancel={jest.fn()} />,
    );
    fireEvent.press(getByText('Delete'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('calls onCancel when Cancel is pressed', () => {
    const onCancel = jest.fn();
    const { getByText } = renderSheet(
      <DeleteConfirmSheet visible={true} onConfirm={jest.fn()} onCancel={onCancel} />,
    );
    fireEvent.press(getByText('Cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('calls onCancel when backdrop is pressed', () => {
    const onCancel = jest.fn();
    const { getByTestId } = renderSheet(
      <DeleteConfirmSheet visible={true} onConfirm={jest.fn()} onCancel={onCancel} />,
    );
    const backdrop = getByTestId('delete-sheet-backdrop');
    fireEvent.press(backdrop);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
