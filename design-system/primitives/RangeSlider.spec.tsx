import { fireEvent, render } from '@testing-library/react-native';
import { ThemeProvider, type ThemeMode } from '../index';
import { RangeSlider, clampRangeMax, clampRangeMin } from './RangeSlider';

// Traveled from features/sets/components/rangeSlider.spec.tsx (DS-8).
async function renderRange(ui: React.ReactElement, mode: ThemeMode = 'light', direction: 'ltr' | 'rtl' = 'ltr') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}

const baseProps = {
  enabled: true,
  onToggle: jest.fn(),
  label: 'Sum range',
  onMinChange: jest.fn(),
  onMaxChange: jest.fn(),
  // Guru's scale: the 100-130 selection sits outside the 0-100
  // default scale, and the readout now clamps to the scale (R1).
  min: 50,
  max: 200,
};

describe('design-system RangeSlider', () => {
  it('shows both ends of the selection', async () => {
    const { getByText } = await renderRange(
      <RangeSlider {...baseProps} minValue={100} maxValue={130} step={1} />,
    );
    expect(getByText('Min')).toBeTruthy();
    expect(getByText('Max')).toBeTruthy();
    expect(getByText('100')).toBeTruthy();
    expect(getByText('130')).toBeTruthy();
  });

  it('names each thumb for assistive tech', async () => {
    const { getByLabelText } = await renderRange(
      <RangeSlider {...baseProps} minValue={100} maxValue={130} step={1} />,
    );
    expect(getByLabelText('Sum range minimum slider, current value 100')).toBeTruthy();
    expect(getByLabelText('Sum range maximum slider, current value 130')).toBeTruthy();
    expect(getByLabelText('Sum range minimum value 100')).toBeTruthy();
    expect(getByLabelText('Sum range maximum value 130')).toBeTruthy();
  });

  it('dims both sliders when the filter is off, in dark RTL too', async () => {
    const { getByTestId } = await renderRange(
      <RangeSlider {...baseProps} enabled={false} minValue={100} maxValue={130} step={1} />,
      'dark',
      'rtl',
    );
    expect(getByTestId('range-slider-tracks')).toHaveStyle({ opacity: 0.4 });
  });

  it('accessibility increment/decrement cannot cross the other thumb', async () => {
    // Continuous 50-200 (guru sum range): one step is a tenth of
    // the range (15), so 125 + 15 would cross maxValue 130 and
    // 135 - 15 would cross minValue 130; both clamp to the other
    // thumb through the same handlers the gesture commits via.
    const onMinChange = jest.fn();
    const onMaxChange = jest.fn();
    const { getByLabelText, rerender } = await renderRange(
      <RangeSlider
        {...baseProps}
        minValue={125}
        maxValue={130}
        onMinChange={onMinChange}
        onMaxChange={onMaxChange}
        min={50}
        max={200}
      />,
    );
    await fireEvent(
      getByLabelText('Sum range minimum slider, current value 125.00'),
      'accessibilityAction',
      { nativeEvent: { actionName: 'increment' } },
    );
    expect(onMinChange).toHaveBeenCalledWith(130);
    await rerender(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <RangeSlider
          {...baseProps}
          minValue={130}
          maxValue={135}
          onMinChange={onMinChange}
          onMaxChange={onMaxChange}
          min={50}
          max={200}
        />
      </ThemeProvider>,
    );
    await fireEvent(
      getByLabelText('Sum range maximum slider, current value 135.00'),
      'accessibilityAction',
      { nativeEvent: { actionName: 'decrement' } },
    );
    expect(onMaxChange).toHaveBeenCalledWith(130);
  });

  it('localized captions and names override the English defaults', async () => {
    const { getByText, getByLabelText } = await renderRange(
      <RangeSlider
        {...baseProps}
        minValue={100}
        maxValue={130}
        step={1}
        minLabel="מינימום"
        maxLabel="מקסימום"
        minAccessibilityLabel={(v) => `מינימום ${v}`}
        maxAccessibilityLabel={(v) => `מקסימום ${v}`}
      />,
    );
    expect(getByText('מינימום')).toBeTruthy();
    expect(getByText('מקסימום')).toBeTruthy();
    expect(getByLabelText('מינימום 100')).toBeTruthy();
    expect(getByLabelText('מקסימום 130')).toBeTruthy();
  });
});

describe('clamping', () => {
  it('the min thumb stops at the max thumb', () => {
    expect(clampRangeMin(140, 130)).toBe(130);
    expect(clampRangeMin(90, 130)).toBe(90);
    expect(clampRangeMin(90, undefined)).toBe(90);
  });

  it('the max thumb stops at the min thumb', () => {
    expect(clampRangeMax(80, 100)).toBe(100);
    expect(clampRangeMax(150, 100)).toBe(150);
    expect(clampRangeMax(150, undefined)).toBe(150);
  });
});
