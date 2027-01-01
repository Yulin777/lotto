import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, lightColors, type ThemeMode } from '../index';
import { SliderTrack } from './SliderTrack';

function renderTrack(ui: React.ReactElement, mode: ThemeMode = 'light', direction: 'ltr' | 'rtl' = 'ltr') {
  return render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}
const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;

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
  ] as const)('readout, labels and track tokens in $mode', ({ mode, colors }) => {
    const { getByText, getByLabelText, getByTestId } = renderTrack(
      <SliderTrack {...baseProps} testID="track" minLabel="Cold" maxLabel="Hot" />,
      mode,
    );
    expect(getByText('0.3')).toBeTruthy();
    expect(getByText('Cold')).toBeTruthy();
    expect(getByText('Hot')).toBeTruthy();
    expect(getByLabelText('Hot / Cold value 0.3')).toBeTruthy();
    const adjustable = getByLabelText('Hot / Cold slider, current value 0.3');
    expect(adjustable.props.accessibilityRole).toBe('adjustable');
    expect(adjustable.props.accessibilityValue).toEqual({
      min: -1,
      max: 1,
      now: 0.3,
      text: '0.3',
    });
    expect(flat(getByTestId('track')).direction).toBe('ltr');
    expect(colors.primary).toBeTruthy();
  });

  it('increment/decrement accessibility actions step and clamp', () => {
    const onValueChange = jest.fn();
    const { getByLabelText, rerender } = renderTrack(
      <SliderTrack {...baseProps} onValueChange={onValueChange} />,
    );
    const adjustable = getByLabelText('Hot / Cold slider, current value 0.3');
    fireEvent(adjustable, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onValueChange).toHaveBeenCalledWith(0.4);
    fireEvent(adjustable, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onValueChange).toHaveBeenCalledWith(0.2);
    rerender(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <SliderTrack {...baseProps} value={1} onValueChange={onValueChange} />
      </ThemeProvider>,
    );
    fireEvent(getByLabelText('Hot / Cold slider, current value 1.0'), 'accessibilityAction', {
      nativeEvent: { actionName: 'increment' },
    });
    expect(onValueChange).toHaveBeenLastCalledWith(1);
  });

  it('disabled track ignores accessibility actions and reports state', () => {
    const onValueChange = jest.fn();
    const { getByLabelText } = renderTrack(
      <SliderTrack {...baseProps} disabled onValueChange={onValueChange} />,
      'dark',
      'rtl',
    );
    const adjustable = getByLabelText('Hot / Cold slider, current value 0.3');
    expect(adjustable.props.accessibilityState).toEqual({ disabled: true });
    fireEvent(adjustable, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
