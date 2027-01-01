import { act, fireEvent, render } from '@testing-library/react-native';
import {
  AccessibilityInfo,
  Animated,
  StyleSheet,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { ThemeProvider, darkColors, icons, lightColors, type ThemeMode } from '../index';
import { Icon } from './Icon';
import { SegmentedControl } from './SegmentedControl';
import { resetReduceMotionState } from './useReduceMotion';

const SCHEMES = [
  { mode: 'light', colors: lightColors },
  { mode: 'dark', colors: darkColors },
] as const;

async function renderControl(
  ui: React.ReactElement,
  mode: ThemeMode = 'light',
  direction: 'ltr' | 'rtl' = 'ltr',
) {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}
const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;
// The host node carries the resolved Animated value as a number.
const indicatorX = (n: { props: { style?: unknown } }) =>
  (flat(n).transform as { translateX: number }[])[0].translateX;
const layout308 = { nativeEvent: { layout: { width: 308, height: 52, x: 0, y: 0 } } };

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
  beforeEach(resetReduceMotionState);

  beforeEach(() => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  });
  afterEach(() => jest.restoreAllMocks());
  // Flush the shared reduced-motion read so its settle lands in act.
  const flush = async () => {
    await act(async () => {});
  };
  it.each(SCHEMES)('radiogroup/radio semantics, tones and AA in $mode', async ({ mode, colors }) => {
    const { getByTestId, getByText } = await renderControl(themeControl(jest.fn()), mode);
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
    const { getByTestId, rerender } = await renderControl(themeControl(onValueChange));
    await fireEvent.press(getByTestId('item-dark'));
    expect(onValueChange).toHaveBeenCalledWith('dark');
    await rerender(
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
    await fireEvent.press(getByTestId('item-off'));
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it.each([
    { direction: 'ltr', expectedX: 100 },
    { direction: 'rtl', expectedX: -100 },
  ] as const)(
    'indicator anchored at logical start, translates toward logical end in $direction',
    async ({ direction, expectedX }) => {
      // Index 1 of 3 in a 308pt track: segmentWidth = (308 - 8) / 3
      // = 100. RTL must translate -100 (toward the physical left,
      // the logical end) — dropping the RTL sign slides it under
      // the wrong item in HE/AR, the headline delta vs profile's
      // forced LTR (R1 mutation survived without this pin).
      const { getByTestId, queryByTestId } = await renderControl(
        themeControl(jest.fn(), 'light'),
        'dark',
        direction,
      );
      await flush();
      expect(queryByTestId('seg-indicator')).toBeNull();
      await fireEvent(getByTestId('seg'), 'layout', layout308);
      const indicator = getByTestId('seg-indicator');
      const s = flat(indicator);
      expect(s.start).toBe(4);
      expect(s.width).toBe(100);
      expect(indicatorX(indicator)).toBe(expectedX);
      expect(s.backgroundColor).toBe(darkColors.surface);
      expect(flat(getByTestId('seg')).direction).toBe(direction);
    },
  );

  it('reduced motion on (or unknown) jumps the indicator; known-off animates', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    let resolveRead: ((v: boolean) => void) | undefined;
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockImplementation(() => new Promise<boolean>((res) => { resolveRead = res; }));
    const wrap = (value: string) => (
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        {themeControl(jest.fn(), value)}
      </ThemeProvider>
    );
    const r = await render(wrap('system'));
    await fireEvent(r.getByTestId('seg'), 'layout', layout308);
    expect(indicatorX(r.getByTestId('seg-indicator'))).toBe(0);
    // Unknown yet: a value change jumps, never animates, so a
    // reduced-motion user cannot see motion before the read lands.
    await r.rerender(wrap('dark'));
    expect(indicatorX(r.getByTestId('seg-indicator'))).toBe(200);
    expect(timing).not.toHaveBeenCalled();
    await act(async () => resolveRead?.(true));
    await r.rerender(wrap('light'));
    expect(indicatorX(r.getByTestId('seg-indicator'))).toBe(100);
    expect(timing).not.toHaveBeenCalled();
    await r.unmount();

    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const off = await render(wrap('system'));
    await flush();
    await fireEvent(off.getByTestId('seg'), 'layout', layout308);
    expect(timing).not.toHaveBeenCalled(); // first positioning never animates
    await off.rerender(wrap('dark'));
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing.mock.calls[0][1]).toEqual({
      toValue: 200,
      duration: 200, // motion.base
      useNativeDriver: true,
    });
    await off.unmount();
  });

  it('unknown value checks nothing and hides the indicator', async () => {
    const { getByTestId, queryByTestId } = await renderControl(themeControl(jest.fn(), 'loading'));
    await flush();
    await fireEvent(getByTestId('seg'), 'layout', {
      nativeEvent: { layout: { width: 308, height: 52, x: 0, y: 0 } },
    });
    expect(queryByTestId('seg-indicator')).toBeNull();
    expect(getByTestId('item-system').props.accessibilityState.checked).toBe(false);
  });

  it('cast style cannot restyle the track; contract violations throw in dev', async () => {
    const { getByTestId } = await renderControl(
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
    await expect(async () => {
      await renderControl(
        <SegmentedControl value="on" onValueChange={jest.fn()} accessibilityLabel="">
          <SegmentedControl.Item value="on">On</SegmentedControl.Item>
        </SegmentedControl>,
      );
    }).rejects.toThrow(/non-empty/);
    await expect(async () => {
      await renderControl(
        <SegmentedControl value="on" onValueChange={jest.fn()} accessibilityLabel="State">
          <SegmentedControl.Item value="on">On</SegmentedControl.Item>
          <SegmentedControl.Item value="on">Again</SegmentedControl.Item>
        </SegmentedControl>,
      );
    }).rejects.toThrow(/unique/);
    await expect(async () => {
      await renderControl(<SegmentedControl.Item value="on">On</SegmentedControl.Item>);
    }).rejects.toThrow(
      /within SegmentedControl/,
    );
    spy.mockRestore();
  });
});
