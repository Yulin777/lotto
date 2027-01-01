import { fireEvent, render } from '@testing-library/react-native';
import { ThemeProvider, type ThemeMode } from '../index';
import { Slider } from './Slider';

// Traveled from features/sets/components/slider.spec.tsx (DS-8): same
// assertions, DS ThemeProvider instead of the UI store.
async function renderSlider(ui: React.ReactElement, mode: ThemeMode = 'light', direction: 'ltr' | 'rtl' = 'ltr') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}

const baseProps = {
  enabled: true,
  onToggle: jest.fn(),
  label: 'Hot / Cold',
  onValueChange: jest.fn(),
};

describe('design-system Slider', () => {
  it('shows the current value under the toggle', async () => {
    const { getByText, getByLabelText } = await renderSlider(
      <Slider {...baseProps} value={0.3} step={0.1} minimumValue={-1} maximumValue={1} />,
    );
    expect(getByText('0.3')).toBeTruthy();
    expect(getByLabelText('Hot / Cold value 0.3')).toBeTruthy();
  });

  it('shows the minimum value at the scale end', async () => {
    const { getByText } = await renderSlider(
      <Slider {...baseProps} value={2} minimumValue={2} maximumValue={9} step={1} />,
    );
    expect(getByText('2')).toBeTruthy();
  });

  it('renders the end labels when the filter names them', async () => {
    const { getByText } = await renderSlider(
      <Slider {...baseProps} value={0.5} step={0.1} minLabel="Cold" maxLabel="Hot" />,
    );
    expect(getByText('Cold')).toBeTruthy();
    expect(getByText('Hot')).toBeTruthy();
  });

  it('dims the slider when the filter is off, in dark RTL too', async () => {
    const { getByTestId } = await renderSlider(
      <Slider {...baseProps} enabled={false} value={0.5} step={0.1} />,
      'dark',
      'rtl',
    );
    expect(getByTestId('slider-track')).toHaveStyle({ opacity: 0.4 });
  });

  it('exposes the slider value to assistive tech', async () => {
    const { getByLabelText } = await renderSlider(
      <Slider {...baseProps} value={0.4} step={0.1} minimumValue={0} maximumValue={1} />,
    );
    expect(getByLabelText('Hot / Cold slider, current value 0.4')).toBeTruthy();
  });

  it('toggle flips enabled through onToggle with switch semantics', async () => {
    const onToggle = jest.fn();
    const { getByLabelText } = await renderSlider(
      <Slider {...baseProps} onToggle={onToggle} value={0.5} step={0.1} />,
    );
    const toggle = getByLabelText('Hot / Cold');
    expect(toggle.props.accessibilityRole).toBe('switch');
    expect(toggle.props.accessibilityState).toEqual({ checked: true, disabled: false });
    await fireEvent.press(toggle);
    expect(onToggle).toHaveBeenCalledWith(false);
  });

  it('localized accessible names override the English defaults', async () => {
    const { getByLabelText } = await renderSlider(
      <Slider
        {...baseProps}
        value={0.4}
        step={0.1}
        accessibilityLabel={(v) => `מחוון, ערך ${v}`}
        valueAccessibilityLabel={(v) => `ערך ${v}`}
      />,
    );
    expect(getByLabelText('מחוון, ערך 0.4')).toBeTruthy();
    expect(getByLabelText('ערך 0.4')).toBeTruthy();
  });
});
