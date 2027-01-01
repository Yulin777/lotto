import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, icons, lightColors, type ThemeMode } from '../index';
import { Icon } from './Icon';
import { ListRow } from './ListRow';
import { Text } from './Text';

const SCHEMES = [
  { mode: 'light', colors: lightColors },
  { mode: 'dark', colors: darkColors },
] as const;

async function renderRow(ui: React.ReactElement, mode: ThemeMode = 'light', direction: 'ltr' | 'rtl' = 'ltr') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}
// v14 renders host elements only, so the Pressable's style function is not in
// the tree: pressing the host in flips the state that function receives, and the
// resolved style is what these specs assert now.
const touchEvent = { persist: () => {}, nativeEvent: {}, currentTarget: null, target: null } as never;
const pressIn = async (node: Parameters<typeof fireEvent>[0]) =>
  fireEvent(node, 'responderGrant', touchEvent);

const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;

function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16) / 255);
    const lin = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('design-system ListRow', () => {
  it.each(SCHEMES)('static label/description/trailing, no role, AA in $mode', async ({ mode, colors }) => {
    const { getByTestId, getByText } = await renderRow(
      <ListRow
        testID="row"
        label="Language"
        description="Applies to the whole app"
        trailing={<Text variant="bodySm" tone="secondary">English</Text>}
      />,
      mode,
    );
    expect(getByTestId('row').props.accessibilityRole).toBeUndefined();
    expect(getByTestId('row').props.onPress).toBeUndefined();
    expect((flat(getByText('Language')) as TextStyle).color).toBe(colors.text);
    expect((flat(getByText('Applies to the whole app')) as TextStyle).color).toBe(
      colors.textSecondary,
    );
    expect(contrast(colors.text, colors.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.textSecondary, colors.surface)).toBeGreaterThanOrEqual(4.5);
    expect(flat(getByTestId('row')).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('pressable row: button role, derived state, press + disabled', async () => {
    const onPress = jest.fn();
    const { getByTestId, rerender } = await renderRow(
      <ListRow
        testID="row"
        label="What's new"
        leading={<Icon icon={icons.Sparkles} size="sm" tone="secondary" />}
        trailing={<Icon icon={icons.ChevronRight} size="sm" directional />}
        onPress={onPress}
      />,
    );
    expect(getByTestId('row').props.accessibilityRole).toBe('button');
    expect(getByTestId('row').props.accessibilityLabel).toBe("What's new");
    expect(getByTestId('row').props.accessibilityState).toEqual({ disabled: false });
    await fireEvent.press(getByTestId('row'));
    expect(onPress).toHaveBeenCalledTimes(1);
    await rerender(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <ListRow testID="row" label="What's new" disabled onPress={onPress} />
      </ThemeProvider>,
    );
    expect(getByTestId('row').props.accessibilityState).toEqual({ disabled: true });
    await fireEvent.press(getByTestId('row'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(SCHEMES)('selected row rests on surfaceSecondary with selected state in $mode', async ({ mode, colors }) => {
    const { getByTestId } = await renderRow(
      <ListRow testID="row" label="English" selected onPress={jest.fn()} />,
      mode,
    );
    expect(getByTestId('row').props.accessibilityState).toEqual({
      disabled: false,
      selected: true,
    });
    const resting = flat(getByTestId('row'));
    expect(resting.backgroundColor).toBe(colors.surfaceSecondary);
    expect(contrast(colors.text, colors.surfaceSecondary)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(SCHEMES)('pressed fill is surfaceSecondary in $mode; disabled does not fill', async ({ mode, colors }) => {
    const { getByTestId, rerender } = await renderRow(
      <ListRow testID="row" label="What's new" onPress={jest.fn()} />,
      mode,
    );
    // Resting fill first, then the pressed fill while the press is happening.
    // R1: pressed -> transparent survived unpinned.
    expect(flat(getByTestId('row')).backgroundColor).toBe('transparent');
    await pressIn(getByTestId('row'));
    const pressed = flat(getByTestId('row'));
    expect(pressed.backgroundColor).toBe(colors.surfaceSecondary);
    expect(contrast(colors.text, colors.surfaceSecondary)).toBeGreaterThanOrEqual(4.5);
    await rerender(
      <ThemeProvider mode={mode} onModeChange={jest.fn()}>
        <ListRow testID="row" label="What's new" disabled onPress={jest.fn()} />
      </ThemeProvider>,
    );
    // A disabled row ignores the press: no fill, dimmed instead.
    await pressIn(getByTestId('row'));
    const disabledPressed = flat(getByTestId('row'));
    expect(disabledPressed.backgroundColor).toBe('transparent');
    expect(disabledPressed.opacity).toBe(0.5);
  });

  it('RTL direction injected; cast style cannot shrink or restyle the row', async () => {
    const { getByTestId } = await renderRow(
      <ListRow
        testID="row"
        label="Theme"
        style={{ minHeight: 20, height: 20, backgroundColor: 'red', opacity: 0.2 } as never}
      />,
      'dark',
      'rtl',
    );
    const s = flat(getByTestId('row'));
    expect(s.direction).toBe('rtl');
    expect(s.minHeight).toBe(44);
    expect(s.height).toBeUndefined();
    expect(s.backgroundColor).toBe('transparent');
    expect(s.opacity).toBe(1);
  });

  it('empty pressable name throws in dev', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await renderRow(<ListRow label="" onPress={jest.fn()} />);
    }).rejects.toThrow(/non-empty/);
    spy.mockRestore();
  });
});
