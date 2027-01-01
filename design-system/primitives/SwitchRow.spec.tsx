import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, icons, lightColors, type ThemeMode } from '../index';
import { Icon } from './Icon';
import { SwitchRow } from './SwitchRow';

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

describe('design-system SwitchRow', () => {
  it.each(SCHEMES)('RN Switch token styling in $mode', async ({ mode, colors }) => {
    const { getByText, getByTestId } = await renderRow(
      <SwitchRow
        testID="row"
        label="Notifications"
        description="Draw reminders"
        leading={<Icon icon={icons.Bell} size="sm" tone="secondary" />}
        value
        onValueChange={jest.fn()}
        accessibilityLabel="Toggle notifications"
      />,
      mode,
    );
    expect(getByText('Notifications')).toBeTruthy();
    expect(getByText('Draw reminders')).toBeTruthy();
    // v14 renders host elements only, so the Switch component is gone and the
    // host it renders is what these tokens reach. RN maps the props it is
    // given onto the platform view: trackColor.false -> tintColor,
    // trackColor.true -> onTintColor, thumbColor -> thumbTintColor, and
    // ios_backgroundColor -> the view's own background. Same tokens, one
    // layer lower.
    const sw = getByTestId('row-switch');
    expect(sw.props.tintColor).toBe(colors.border);
    expect(sw.props.onTintColor).toBe(colors.primary);
    expect(sw.props.thumbTintColor).toBe(colors.surface);
    // Web on-state thumb: react-native-web ignores thumbColor when
    // on and defaults activeThumbColor to teal (#282 rows shots).
    expect(sw.props.activeThumbColor).toBe(colors.surface);
    expect(StyleSheet.flatten(sw.props.style as ViewStyle)?.backgroundColor).toBe(colors.border);
    expect(sw.props.accessibilityRole).toBe('switch');
    expect(sw.props.accessibilityLabel).toBe('Toggle notifications');
    expect(sw.props.accessibilityState).toEqual({ checked: true, disabled: false });
    expect(flat(getByTestId('row')).opacity).toBe(1);
    // Boundary contrast, documented acceptance (see SwitchRow.tsx):
    // off track `border` on `surface` — and thumb `surface` on that
    // track, the same pair — is ~1.3:1, under the 3:1 non-text
    // boundary guideline; profile-verbatim, pending Ivan's #216
    // decision. On track `primary` on `surface` clears 3:1. Pinning
    // the accepted values forces a deliberate spec update if the
    // off token is ever strengthened.
    expect(contrast(colors.border, colors.surface)).toBeCloseTo(
      mode === 'light' ? 1.34 : 1.28,
      2,
    );
    expect(contrast(colors.border, colors.surface)).toBeLessThan(3);
    expect(contrast(colors.primary, colors.surface)).toBeGreaterThanOrEqual(3);
  });

  it('value change flows through onValueChange; label is the default name', async () => {
    const onValueChange = jest.fn();
    const { getByTestId } = await renderRow(
      <SwitchRow testID="row" label="Notifications" value={false} onValueChange={onValueChange} />,
    );
    const sw = getByTestId('row-switch');
    expect(sw.props.accessibilityLabel).toBe('Notifications');
    expect(sw.props.accessibilityState).toEqual({ checked: false, disabled: false });
    await fireEvent(sw, 'valueChange', true);
    expect(onValueChange).toHaveBeenCalledWith(true);
    expect(flat(getByTestId('row')).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('disabled dims the whole row; state derived; RTL injected; cast style clamped', async () => {
    const { getByTestId } = await renderRow(
      <SwitchRow
        testID="row"
        label="Notifications"
        value
        disabled
        onValueChange={jest.fn()}
        style={{ minHeight: 10, backgroundColor: 'red', opacity: 0.2 } as never}
      />,
      'dark',
      'rtl',
    );
    expect(getByTestId('row-switch').props.accessibilityState).toEqual({
      checked: true,
      disabled: true,
    });
    expect(getByTestId('row-switch').props.disabled).toBe(true);
    const s = flat(getByTestId('row'));
    expect(s.direction).toBe('rtl');
    expect(s.minHeight).toBe(44);
    expect(s.backgroundColor).toBeUndefined();
    // Disabled dims label/description/leading too (DISABLED_OPACITY,
    // as ListRow/Toggle/SegmentedControl); a cast opacity cannot
    // un-dim it (R1).
    expect(s.opacity).toBe(0.5);
  });

  it('empty accessible name throws in dev', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await renderRow(<SwitchRow label="" value onValueChange={jest.fn()} />);
    }).rejects.toThrow(/non-empty/);
    spy.mockRestore();
  });
});
