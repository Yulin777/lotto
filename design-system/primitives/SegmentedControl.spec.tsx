import { act, fireEvent, render } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, icons, lightColors, type ThemeMode } from '../index';
import { Icon } from './Icon';
import { SegmentedControl } from './SegmentedControl';

const SCHEMES = [
  { mode: 'light', colors: lightColors },
  { mode: 'dark', colors: darkColors },
] as const;

function renderControl(
  ui: React.ReactElement,
  mode: ThemeMode = 'light',
  direction: 'ltr' | 'rtl' = 'ltr',
) {
  return render(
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

const themeControl = (onValueChange: (v: string) => void, value = 'system') => (
  <SegmentedControl testID="seg" value={value} onValueChange={onValueChange} accessibilityLabel="Theme">
    <SegmentedControl.Item value="system" testID="item-system" icon={<Icon icon={icons.Monitor} size="sm" />}>
      System
    </SegmentedControl.Item>
    <SegmentedControl.Item value="light" testID="item-light" icon={<Icon icon={icons.Sun} size="sm" />}>
      Light
    </SegmentedControl.Item>
    <SegmentedControl.Item value="dark" testID="item-dark" icon={<Icon icon={icons.Moon} size="sm" />}>
      Dark
    </SegmentedControl.Item>
  </SegmentedControl>
);

describe('design-system SegmentedControl', () => {
  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  });
  // Flush the shared reduced-motion read so its settle lands in act.
  const flush = async () => {
    await act(async () => {});
  };
  it.each(SCHEMES)('radiogroup/radio semantics, tones and AA in $mode', async ({ mode, colors }) => {
    const { getByTestId, getByText } = renderControl(themeControl(jest.fn()), mode);
    await flush();
    expect(getByTestId('seg').props.accessibilityRole).toBe('radiogroup');
    expect(getByTestId('seg').props.accessibilityLabel).toBe('Theme');
    expect(flat(getByTestId('seg')).backgroundColor).toBe(colors.surfaceSecondary);
    expect(getByTestId('item-system').props.accessibilityRole).toBe('radio');
    expect(getByTestId('item-system').props.accessibilityState).toEqual({
      checked: true,
      disabled: false,
    });
    expect(getByTestId('item-light').props.accessibilityState).toEqual({
      checked: false,
      disabled: false,
    });
    expect((flat(getByText('System')) as TextStyle).color).toBe(colors.text);
    expect((flat(getByText('Light')) as TextStyle).color).toBe(colors.textSecondary);
    expect(contrast(colors.text, colors.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.textSecondary, colors.surfaceSecondary)).toBeGreaterThanOrEqual(4.5);
    expect(flat(getByTestId('item-system')).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('pressing an item reports its value; disabled item/group do not', async () => {
    const onValueChange = jest.fn();
    const { getByTestId, rerender } = renderControl(themeControl(onValueChange));
    fireEvent.press(getByTestId('item-dark'));
    expect(onValueChange).toHaveBeenCalledWith('dark');
    rerender(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <SegmentedControl value="on" onValueChange={onValueChange} accessibilityLabel="State" disabled>
          <SegmentedControl.Item value="on" testID="item-on">
            On
          </SegmentedControl.Item>
          <SegmentedControl.Item value="off" testID="item-off">
            Off
          </SegmentedControl.Item>
        </SegmentedControl>
      </ThemeProvider>,
    );
    await flush();
    expect(getByTestId('item-off').props.accessibilityState).toEqual({
      checked: false,
      disabled: true,
    });
    fireEvent.press(getByTestId('item-off'));
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('indicator appears after layout, anchored at logical start; RTL direction injected', async () => {
    const { getByTestId, queryByTestId } = renderControl(themeControl(jest.fn(), 'light'), 'dark', 'rtl');
    await flush();
    expect(queryByTestId('seg-indicator')).toBeNull();
    fireEvent(getByTestId('seg'), 'layout', {
      nativeEvent: { layout: { width: 308, height: 52, x: 0, y: 0 } },
    });
    const indicator = getByTestId('seg-indicator');
    const s = flat(indicator);
    expect(s.start).toBe(4);
    expect(s.width).toBe(100);
    expect(s.backgroundColor).toBe(darkColors.surface);
    expect(flat(getByTestId('seg')).direction).toBe('rtl');
  });

  it('unknown value checks nothing and hides the indicator', async () => {
    const { getByTestId, queryByTestId } = renderControl(themeControl(jest.fn(), 'loading'));
    await flush();
    fireEvent(getByTestId('seg'), 'layout', {
      nativeEvent: { layout: { width: 308, height: 52, x: 0, y: 0 } },
    });
    expect(queryByTestId('seg-indicator')).toBeNull();
    expect(getByTestId('item-system').props.accessibilityState.checked).toBe(false);
  });

  it('cast style cannot restyle the track; contract violations throw in dev', async () => {
    const { getByTestId } = renderControl(
      <SegmentedControl
        testID="seg"
        value="on"
        onValueChange={jest.fn()}
        accessibilityLabel="State"
        style={{ height: 10, backgroundColor: 'red', opacity: 0.2 } as never}
      >
        <SegmentedControl.Item value="on">On</SegmentedControl.Item>
        <SegmentedControl.Item value="off">Off</SegmentedControl.Item>
      </SegmentedControl>,
    );
    await flush();
    const s = flat(getByTestId('seg'));
    expect(s.height).toBeUndefined();
    expect(s.backgroundColor).toBe(lightColors.surfaceSecondary);
    expect(s.opacity).toBe(1);

    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      renderControl(
        <SegmentedControl value="on" onValueChange={jest.fn()} accessibilityLabel="">
          <SegmentedControl.Item value="on">On</SegmentedControl.Item>
        </SegmentedControl>,
      ),
    ).toThrow(/non-empty/);
    expect(() =>
      renderControl(
        <SegmentedControl value="on" onValueChange={jest.fn()} accessibilityLabel="State">
          <SegmentedControl.Item value="on">On</SegmentedControl.Item>
          <SegmentedControl.Item value="on">Again</SegmentedControl.Item>
        </SegmentedControl>,
      ),
    ).toThrow(/unique/);
    expect(() => renderControl(<SegmentedControl.Item value="on">On</SegmentedControl.Item>)).toThrow(
      /within SegmentedControl/,
    );
    spy.mockRestore();
  });
});
