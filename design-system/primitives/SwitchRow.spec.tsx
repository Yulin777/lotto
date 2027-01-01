import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet, Switch, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, icons, lightColors, type ThemeMode } from '../index';
import { Icon } from './Icon';
import { SwitchRow } from './SwitchRow';

const SCHEMES = [
  { mode: 'light', colors: lightColors },
  { mode: 'dark', colors: darkColors },
] as const;

function renderRow(ui: React.ReactElement, mode: ThemeMode = 'light', direction: 'ltr' | 'rtl' = 'ltr') {
  return render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}
const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;

describe('design-system SwitchRow', () => {
  it.each(SCHEMES)('RN Switch token styling in $mode', ({ mode, colors }) => {
    const { UNSAFE_getByType, getByText } = renderRow(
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
    const sw = UNSAFE_getByType(Switch);
    expect(sw.props.trackColor).toEqual({ false: colors.border, true: colors.primary });
    expect(sw.props.thumbColor).toBe(colors.surface);
    expect(sw.props.ios_backgroundColor).toBe(colors.border);
    expect(sw.props.accessibilityRole).toBe('switch');
    expect(sw.props.accessibilityLabel).toBe('Toggle notifications');
    expect(sw.props.accessibilityState).toEqual({ checked: true, disabled: false });
  });

  it('value change flows through onValueChange; label is the default name', () => {
    const onValueChange = jest.fn();
    const { getByTestId } = renderRow(
      <SwitchRow testID="row" label="Notifications" value={false} onValueChange={onValueChange} />,
    );
    const sw = getByTestId('row-switch');
    expect(sw.props.accessibilityLabel).toBe('Notifications');
    expect(sw.props.accessibilityState).toEqual({ checked: false, disabled: false });
    fireEvent(sw, 'valueChange', true);
    expect(onValueChange).toHaveBeenCalledWith(true);
    expect(flat(getByTestId('row')).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('disabled state derived; RTL injected; cast style clamped', () => {
    const { getByTestId } = renderRow(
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
    expect(s.opacity).toBe(1);
  });

  it('empty accessible name throws in dev', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      renderRow(<SwitchRow label="" value onValueChange={jest.fn()} />),
    ).toThrow(/non-empty/);
    spy.mockRestore();
  });
});
