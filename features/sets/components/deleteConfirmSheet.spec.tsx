import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, lightColors, resetReduceMotionState } from '@/design-system';
import { DeleteConfirmSheet } from './deleteConfirmSheet';

// The DS Sheet reads the strict DS ThemeProvider (app root provides
// it); bare renders no longer fall back through the lib/theme shim.
async function renderSheet(ui: React.ReactElement, mode: 'light' | 'dark' = 'light') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()}>
      {ui}
    </ThemeProvider>,
  );
}
const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;
const flatText = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as TextStyle) as TextStyle;

describe('DeleteConfirmSheet', () => {
  beforeEach(resetReduceMotionState);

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

  it('renders heading and body text when visible', async () => {
    const { getByText } = await renderSheet(
      <DeleteConfirmSheet visible={true} onConfirm={jest.fn()} onCancel={jest.fn()} />,
    );
    expect(getByText('Delete this set?')).toBeTruthy();
    expect(getByText("This action cannot be undone.")).toBeTruthy();
  });

  it('runs on the DS Sheet shell with pre-migration parity values (DS-7)', async () => {
    const { getByTestId } = await renderSheet(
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

  it('dark shell parity: dark overlay/surface/border, same geometry', async () => {
    const { getByTestId } = await renderSheet(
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

  it('content is DS Text/Button with the DS-9 token values, light and dark (#217)', async () => {
    for (const [mode, colors] of [
      ['light', lightColors],
      ['dark', darkColors],
    ] as const) {
      const { getByTestId, getByText, unmount } = await renderSheet(
        <DeleteConfirmSheet visible={true} onConfirm={jest.fn()} onCancel={jest.fn()} />,
        mode,
      );
      const title = flatText(getByTestId('delete-sheet-title'));
      expect(title.fontSize).toBe(17);
      expect(title.fontWeight).toBe('600');
      expect(title.lineHeight).toBe(22);
      expect(title.color).toBe(colors.text);
      expect(title.textAlign).toBe('center');
      expect(title.marginBottom).toBe(4);
      expect(getByTestId('delete-sheet-title').props.accessibilityRole).toBe('header');
      const body = flatText(getByTestId('delete-sheet-body'));
      expect(body.fontSize).toBe(13.5);
      expect(body.fontWeight).toBe('500');
      expect(body.lineHeight).toBe(19);
      expect(body.color).toBe(colors.textSecondary);
      expect(body.marginBottom).toBe(16);
      const confirm = flat(getByTestId('delete-sheet-confirm'));
      expect(confirm.backgroundColor).toBe(colors.dangerSubtle);
      expect(confirm.borderColor).toBe(colors.danger);
      expect(confirm.minHeight).toBe(48);
      expect(confirm.borderWidth).toBe(1);
      expect(confirm.paddingHorizontal).toBe(16);
      expect(confirm.marginBottom).toBe(8);
      // The claimed-exact label, pinned (review R1): body 15/600,
      // lineHeight 21, destructive tone in both schemes.
      const confirmLabel = flatText(getByText('Delete'));
      expect(confirmLabel.fontSize).toBe(15);
      expect(confirmLabel.fontWeight).toBe('600');
      expect(confirmLabel.lineHeight).toBe(21);
      expect(confirmLabel.color).toBe(colors.danger);
      expect(getByTestId('delete-sheet-confirm').props.accessibilityRole).toBe('button');
      expect(getByTestId('delete-sheet-confirm').props.accessibilityLabel).toBe('Delete');
      const cancel = flat(getByTestId('delete-sheet-cancel'));
      expect(cancel.backgroundColor).toBe(colors.surface);
      expect(cancel.borderColor).toBe(colors.borderStrong);
      expect(cancel.minHeight).toBe(48);
      expect(cancel.borderWidth).toBe(1);
      expect(cancel.paddingHorizontal).toBe(16);
      expect(getByTestId('delete-sheet-cancel').props.accessibilityLabel).toBe('Cancel');
      const cancelLabel = flatText(getByText('Cancel'));
      expect(cancelLabel.fontSize).toBe(15);
      expect(cancelLabel.fontWeight).toBe('600');
      expect(cancelLabel.lineHeight).toBe(21);
      expect(cancelLabel.color).toBe(colors.text);
      unmount();
    }
  });

  it('calls onConfirm when Delete is pressed', async () => {
    const onConfirm = jest.fn();
    const { getByText } = await renderSheet(
      <DeleteConfirmSheet visible={true} onConfirm={onConfirm} onCancel={jest.fn()} />,
    );
    await fireEvent.press(getByText('Delete'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('calls onCancel when Cancel is pressed', async () => {
    const onCancel = jest.fn();
    const { getByText } = await renderSheet(
      <DeleteConfirmSheet visible={true} onConfirm={jest.fn()} onCancel={onCancel} />,
    );
    await fireEvent.press(getByText('Cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('calls onCancel when backdrop is pressed', async () => {
    const onCancel = jest.fn();
    const { getByTestId } = await renderSheet(
      <DeleteConfirmSheet visible={true} onConfirm={jest.fn()} onCancel={onCancel} />,
    );
    const backdrop = getByTestId('delete-sheet-backdrop');
    await fireEvent.press(backdrop);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
