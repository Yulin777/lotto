import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, icons, lightColors, type ThemeMode } from '../index';
import { Chip } from './Chip';
import { Icon } from './Icon';

const SCHEMES = [
  { mode: 'light', colors: lightColors },
  { mode: 'dark', colors: darkColors },
] as const;

async function renderChip(ui: React.ReactElement, mode: ThemeMode = 'light', direction: 'ltr' | 'rtl' = 'ltr') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}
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

describe('design-system Chip', () => {
  it.each(SCHEMES)('selected/unselected fills, labels, AA in $mode', async ({ mode, colors }) => {
    const sel = await renderChip(<Chip testID="c" selected onPress={jest.fn()}>Last 30 days</Chip>, mode);
    expect(flat(sel.getByTestId('c')).backgroundColor).toBe(colors.primary);
    expect((flat(sel.getByText('Last 30 days')) as TextStyle).color).toBe(colors.primaryText);
    expect(contrast(colors.primaryText, colors.primary)).toBeGreaterThanOrEqual(4.5);
    await sel.unmount();
    const unsel = await renderChip(<Chip testID="c" onPress={jest.fn()}>All time</Chip>, mode);
    const s = flat(unsel.getByTestId('c'));
    expect(s.backgroundColor).toBe(colors.surface);
    expect(s.borderColor).toBe(colors.borderStrong);
    expect((flat(unsel.getByText('All time')) as TextStyle).color).toBe(colors.textSecondary);
    expect(contrast(colors.textSecondary, colors.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('derives accessibility state from selected: button=selected, radio=checked', async () => {
    const btn = await renderChip(<Chip testID="c" selected onPress={jest.fn()}>Filter</Chip>);
    expect(btn.getByTestId('c').props.accessibilityRole).toBe('button');
    expect(btn.getByTestId('c').props.accessibilityState).toEqual({ selected: true, disabled: false });
    await btn.unmount();
    const radio = await renderChip(<Chip testID="c" role="radio" onPress={jest.fn()}>Range</Chip>);
    expect(radio.getByTestId('c').props.accessibilityRole).toBe('radio');
    expect(radio.getByTestId('c').props.accessibilityState).toEqual({ checked: false, disabled: false });
  });

  it('>=44pt target, pill radius, press + disabled behavior', async () => {
    const onPress = jest.fn();
    const { getByTestId, rerender } = await renderChip(<Chip testID="c" onPress={onPress}>Go</Chip>);
    const s = flat(getByTestId('c'));
    expect(s.minHeight).toBeGreaterThanOrEqual(44);
    expect(s.minWidth).toBeGreaterThanOrEqual(44);
    expect(s.borderRadius).toBe(999);
    await fireEvent.press(getByTestId('c'));
    expect(onPress).toHaveBeenCalledTimes(1);
    await rerender(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <Chip testID="c" disabled onPress={onPress}>Go</Chip>
      </ThemeProvider>,
    );
    expect(getByTestId('c').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(getByTestId('c'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('icon slot inherits label tone; RTL direction injected', async () => {
    const { getByTestId } = await renderChip(
      <Chip testID="c" selected icon={<Icon icon={icons.Lock} size="sm" />} onPress={jest.fn()}>
        Pro range
      </Chip>,
      'dark',
      'rtl',
    );
    expect(getByTestId('c-slot')).toBeTruthy();
    // v14 renders host elements only, so the lucide component the old
    // UNSAFE_getByType found is gone: assert the tone the Icon paints, on the
    // Svg host inside the chip, pinned to one node so a second glyph cannot
    // make this pass by accident.
    const glyphs = getByTestId('c').queryAll((node) => node.type === 'RNSVGSvgView');
    expect(glyphs).toHaveLength(1);
    expect(glyphs[0].props.stroke).toBe(darkColors.primaryText);
    expect(flat(getByTestId('c')).direction).toBe('rtl');
  });

  it('cast style cannot shrink target or restyle selection', async () => {
    const { getByTestId } = await renderChip(
      <Chip
        testID="c"
        selected
        onPress={jest.fn()}
        style={{ minHeight: 20, backgroundColor: 'red', borderRadius: 0, opacity: 0.2 } as never}
      >
        X
      </Chip>,
    );
    const s = flat(getByTestId('c'));
    expect(s.minHeight).toBe(44);
    expect(s.backgroundColor).toBe(lightColors.primary);
    expect(s.borderRadius).toBe(999);
    expect(s.opacity).toBe(1);
  });

  it('empty accessible name throws in dev', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await renderChip(<Chip onPress={jest.fn()}>{''}</Chip>);
    }).rejects.toThrow(/non-empty/);
    spy.mockRestore();
  });
});
