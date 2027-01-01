import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, lightColors, type ThemeMode } from '../index';
import { SliderTrack } from './SliderTrack';

async function renderTrack(ui: React.ReactElement, mode: ThemeMode = 'light', direction: 'ltr' | 'rtl' = 'ltr') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}
const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;
const layout200 = { nativeEvent: { layout: { width: 200, height: 4, x: 0, y: 0 } } };
const action = (name: 'increment' | 'decrement') => ({
  nativeEvent: { actionName: name },
});

const baseProps = {
  value: 0.3,
  onValueChange: jest.fn(),
  min: -1,
  max: 1,
  step: 0.1,
  accessibilityLabel: (v: string) => `Hot / Cold slider, current value ${v}`,
  valueAccessibilityLabel: (v: string) => `Hot / Cold value ${v}`,
};

describe('design-system SliderTrack', () => {
  it.each([
    { mode: 'light', colors: lightColors },
    { mode: 'dark', colors: darkColors },
  ] as const)('readout, labels and track/fill/thumb tokens in $mode', async ({ mode, colors }) => {
    const on = await renderTrack(
      <SliderTrack {...baseProps} testID="track" minLabel="Cold" maxLabel="Hot" />,
      mode,
    );
    expect(on.getByText('0.3')).toBeTruthy();
    expect(on.getByLabelText('Hot / Cold value 0.3')).toBeTruthy();
    const adjustable = on.getByLabelText('Hot / Cold slider, current value 0.3');
    expect(adjustable.props.accessibilityRole).toBe('adjustable');
    expect(adjustable.props.accessibilityValue).toEqual({
      min: -1,
      max: 1,
      now: 0.3,
      text: '0.3',
    });
    expect(flat(on.getByTestId('track')).direction).toBe('ltr');
    // Token pins (R1: fill primary -> danger survived a truthiness
    // check). Thumb renders after track layout.
    await fireEvent(on.getByTestId('track-track'), 'layout', layout200);
    expect(flat(on.getByTestId('track-track')).backgroundColor).toBe(colors.border);
    expect(flat(on.getByTestId('track-fill')).backgroundColor).toBe(colors.primary);
    const thumb = flat(on.getByTestId('track-thumb'));
    expect(thumb.backgroundColor).toBe(colors.surface);
    expect(thumb.borderColor).toBe(colors.primary);
    expect((flat(on.getByText('0.3')) as TextStyle).color).toBe(colors.text);
    expect((flat(on.getByText('Cold')) as TextStyle).color).toBe(colors.textSecondary);
    expect((flat(on.getByText('Hot')) as TextStyle).color).toBe(colors.textSecondary);
    await on.unmount();

    const off = await renderTrack(
      <SliderTrack {...baseProps} testID="track" disabled minLabel="Cold" maxLabel="Hot" />,
      mode,
    );
    await fireEvent(off.getByTestId('track-track'), 'layout', layout200);
    expect(flat(off.getByTestId('track-track')).backgroundColor).toBe(colors.border);
    expect(flat(off.getByTestId('track-fill')).backgroundColor).toBe(colors.textMuted);
    const offThumb = flat(off.getByTestId('track-thumb'));
    expect(offThumb.backgroundColor).toBe(colors.textMuted);
    expect(offThumb.borderColor).toBe(colors.textMuted);
    expect((flat(off.getByText('0.3')) as TextStyle).color).toBe(colors.textSecondary);
    await off.unmount();
  });

  it('increment/decrement accessibility actions step and clamp at both ends', async () => {
    const onValueChange = jest.fn();
    const { getByLabelText, rerender } = await renderTrack(
      <SliderTrack {...baseProps} onValueChange={onValueChange} />,
    );
    const adjustable = getByLabelText('Hot / Cold slider, current value 0.3');
    await fireEvent(adjustable, 'accessibilityAction', action('increment'));
    expect(onValueChange).toHaveBeenCalledWith(0.4);
    await fireEvent(adjustable, 'accessibilityAction', action('decrement'));
    expect(onValueChange).toHaveBeenCalledWith(0.2);
    await rerender(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <SliderTrack {...baseProps} value={1} onValueChange={onValueChange} />
      </ThemeProvider>,
    );
    await fireEvent(
      getByLabelText('Hot / Cold slider, current value 1.0'),
      'accessibilityAction',
      action('increment'),
    );
    expect(onValueChange).toHaveBeenLastCalledWith(1);
    await rerender(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <SliderTrack {...baseProps} value={-1} onValueChange={onValueChange} />
      </ThemeProvider>,
    );
    await fireEvent(
      getByLabelText('Hot / Cold slider, current value -1.0'),
      'accessibilityAction',
      action('decrement'),
    );
    expect(onValueChange).toHaveBeenLastCalledWith(-1);
  });

  it('continuous slider (no step) adjusts by a tenth of the range', async () => {
    // Guru's sum RangeSlider is this case (50-200, no step): one
    // accessibility increment is 15, not a fifth of the range (R1).
    const onValueChange = jest.fn();
    const { getByLabelText, rerender } = await renderTrack(
      <SliderTrack
        value={100}
        onValueChange={onValueChange}
        min={50}
        max={200}
        accessibilityLabel={(v) => `Sum slider, current value ${v}`}
        valueAccessibilityLabel={(v) => `Sum value ${v}`}
      />,
    );
    await fireEvent(
      getByLabelText('Sum slider, current value 100.00'),
      'accessibilityAction',
      action('increment'),
    );
    expect(onValueChange).toHaveBeenLastCalledWith(115);
    await fireEvent(
      getByLabelText('Sum slider, current value 100.00'),
      'accessibilityAction',
      action('decrement'),
    );
    expect(onValueChange).toHaveBeenLastCalledWith(85);
    await rerender(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <SliderTrack
          value={50}
          onValueChange={onValueChange}
          min={50}
          max={200}
          accessibilityLabel={(v) => `Sum slider, current value ${v}`}
          valueAccessibilityLabel={(v) => `Sum value ${v}`}
        />
      </ThemeProvider>,
    );
    await fireEvent(
      getByLabelText('Sum slider, current value 50.00'),
      'accessibilityAction',
      action('decrement'),
    );
    expect(onValueChange).toHaveBeenLastCalledWith(50);
  });

  it('out-of-range value clamps readout, name and accessibilityValue together', async () => {
    const { getByLabelText, getByText, rerender } = await renderTrack(
      <SliderTrack {...baseProps} value={5} />,
    );
    expect(getByText('1.0')).toBeTruthy();
    expect(
      getByLabelText('Hot / Cold slider, current value 1.0').props.accessibilityValue,
    ).toEqual({ min: -1, max: 1, now: 1, text: '1.0' });
    await rerender(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <SliderTrack {...baseProps} value={-5} />
      </ThemeProvider>,
    );
    expect(getByText('-1.0')).toBeTruthy();
    expect(
      getByLabelText('Hot / Cold slider, current value -1.0').props.accessibilityValue,
    ).toEqual({ min: -1, max: 1, now: -1, text: '-1.0' });
  });

  it('disabled track ignores accessibility actions and reports state', async () => {
    const onValueChange = jest.fn();
    const { getByLabelText } = await renderTrack(
      <SliderTrack {...baseProps} disabled onValueChange={onValueChange} />,
      'dark',
      'rtl',
    );
    const adjustable = getByLabelText('Hot / Cold slider, current value 0.3');
    expect(adjustable.props.accessibilityState).toEqual({ disabled: true });
    await fireEvent(adjustable, 'accessibilityAction', action('increment'));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
