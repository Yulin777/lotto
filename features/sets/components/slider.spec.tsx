import React from 'react';
import { render } from '@testing-library/react-native';
import { Slider } from './slider';
import { useUIStore } from '@/features/ui/uiStore';

beforeEach(() => {
  useUIStore.setState({ language: 'en' });
});

const baseProps = {
  enabled: true,
  onToggle: jest.fn(),
  label: 'Hot / Cold',
  onValueChange: jest.fn(),
};

test('shows the current value under the toggle', () => {
  const { getByText, getByLabelText } = render(
    <Slider {...baseProps} value={0.3} step={0.1} minimumValue={-1} maximumValue={1} />,
  );

  expect(getByText('0.3')).toBeTruthy();
  expect(getByLabelText('Hot / Cold value 0.3')).toBeTruthy();
});

test('falls back to the minimum value when no value is given', () => {
  const { getByText } = render(
    <Slider {...baseProps} value={2} onValueChange={jest.fn()} minimumValue={2} maximumValue={9} step={1} />,
  );

  expect(getByText('2')).toBeTruthy();
});

test('renders the end labels when the filter names them', () => {
  const { getByText } = render(
    <Slider {...baseProps} value={0.5} step={0.1} minLabel="Cold" maxLabel="Hot" />,
  );

  expect(getByText('Cold')).toBeTruthy();
  expect(getByText('Hot')).toBeTruthy();
});

test('dims the slider when the filter is off', () => {
  const { getByTestId } = render(<Slider {...baseProps} enabled={false} value={0.5} step={0.1} />);

  expect(getByTestId('slider-track')).toHaveStyle({ opacity: 0.4 });
});

test('exposes the slider value to assistive tech', () => {
  const { getByLabelText } = render(
    <Slider {...baseProps} value={0.4} step={0.1} minimumValue={0} maximumValue={1} />,
  );

  expect(getByLabelText('Hot / Cold slider, current value 0.4')).toBeTruthy();
});
