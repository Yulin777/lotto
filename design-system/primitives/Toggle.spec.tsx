import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, lightColors, type ThemeMode } from '../index';
import { Toggle } from './Toggle';

const SCHEMES = [
  { mode: 'light', colors: lightColors },
  { mode: 'dark', colors: darkColors },
] as const;

async function renderToggle(ui: React.ReactElement, mode: ThemeMode = 'light', direction: 'ltr' | 'rtl' = 'ltr') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}
const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;
type Node = { props: { style?: unknown }; children: Node[] };
// v14 renders host nodes only, so the composite/host duplication the old walk
// stepped through is gone: pressable host -> track host -> thumb host.
const thumbOf = (root: { children: unknown[] }) =>
  flat(((root.children[0] as Node).children[0]) as Node);

describe('design-system Toggle', () => {
  it.each(SCHEMES)('track/thumb tokens on and off in $mode', async ({ mode, colors }) => {
    const on = await renderToggle(<Toggle testID="t" value onToggle={jest.fn()} label="Pairs" />, mode);
    const track = flat(on.getByTestId('t').children[0] as never);
    expect(track.backgroundColor).toBe(colors.primary);
    expect(track.borderColor).toBe(colors.primary);
    expect(track.width).toBe(42);
    expect(track.height).toBe(24);
    expect(track.direction).toBe('ltr');
    // Thumb token pin (R1: thumb -> danger survived track-only pins).
    const thumb = thumbOf(on.getByTestId('t'));
    expect(thumb.backgroundColor).toBe(colors.primaryText);
    expect(thumb.width).toBe(18);
    expect(thumb.height).toBe(18);
    await on.unmount();
    const off = await renderToggle(
      <Toggle testID="t" value={false} onToggle={jest.fn()} label="Pairs" />,
      mode,
    );
    const offTrack = flat(off.getByTestId('t').children[0] as never);
    expect(offTrack.backgroundColor).toBe(colors.surfaceSecondary);
    expect(offTrack.borderColor).toBe(colors.border);
    expect(thumbOf(off.getByTestId('t')).backgroundColor).toBe(colors.textMuted);
  });

  it('switch role/state derived from value; press flips; hitSlop reaches 44pt', async () => {
    const onToggle = jest.fn();
    const { getByTestId, rerender } = await renderToggle(
      <Toggle testID="t" value={false} onToggle={onToggle} label="Pairs" />,
    );
    expect(getByTestId('t').props.accessibilityRole).toBe('switch');
    expect(getByTestId('t').props.accessibilityState).toEqual({ checked: false, disabled: false });
    expect(getByTestId('t').props.accessibilityLabel).toBe('Pairs');
    // 24pt track + 10pt hitSlop top/bottom = the 44pt floor.
    expect(getByTestId('t').props.hitSlop).toEqual({ top: 10, bottom: 10, left: 6, right: 6 });
    await fireEvent.press(getByTestId('t'));
    expect(onToggle).toHaveBeenCalledWith(true);
    await rerender(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <Toggle testID="t" value disabled onToggle={onToggle} label="Pairs" />
      </ThemeProvider>,
    );
    expect(getByTestId('t').props.accessibilityState).toEqual({ checked: true, disabled: true });
    await fireEvent.press(getByTestId('t'));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('cast style cannot resize the fixed box', async () => {
    const { getByTestId } = await renderToggle(
      <Toggle
        testID="t"
        value
        onToggle={jest.fn()}
        label="Pairs"
        style={{ width: 100, height: 100, opacity: 0.2 } as never}
      />,
    );
    const s = flat(getByTestId('t'));
    expect(s.width).toBeUndefined();
    expect(s.height).toBeUndefined();
    expect(s.opacity).toBe(1);
  });

  it('empty accessible name throws in dev; RTL keeps the track LTR', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await renderToggle(<Toggle value onToggle={jest.fn()} label="" />);
    }).rejects.toThrow(/non-empty/);
    spy.mockRestore();
    const { getByTestId } = await renderToggle(
      <Toggle testID="t" value onToggle={jest.fn()} label="Pairs" />,
      'dark',
      'rtl',
    );
    expect(flat(getByTestId('t').children[0] as never).direction).toBe('ltr');
  });
});
