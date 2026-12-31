import React from 'react';
import { render } from '@testing-library/react-native';
import { RangeSlider, clampRangeMax, clampRangeMin } from './rangeSlider';
import { useUIStore } from '@/features/ui/uiStore';

beforeEach(() => {
  useUIStore.setState({ language: 'en' });
});

const baseProps = {
  enabled: true,
  onToggle: jest.fn(),
  label: 'Sum range',
  onMinChange: jest.fn(),
  onMaxChange: jest.fn(),
};

test('shows both ends of the selection', () => {
  const { getByText } = render(
    <RangeSlider {...baseProps} minValue={100} maxValue={130} step={1} />,
  );

  expect(getByText('Min')).toBeTruthy();
  expect(getByText('Max')).toBeTruthy();
  expect(getByText('100')).toBeTruthy();
  expect(getByText('130')).toBeTruthy();
});

test('names each thumb for assistive tech', () => {
  const { getByLabelText } = render(
    <RangeSlider {...baseProps} minValue={100} maxValue={130} step={1} />,
  );

  expect(getByLabelText('Sum range minimum slider, current value 100')).toBeTruthy();
  expect(getByLabelText('Sum range maximum slider, current value 130')).toBeTruthy();
});

test('dims both sliders when the filter is off', () => {
  const { getByTestId } = render(
    <RangeSlider {...baseProps} enabled={false} minValue={100} maxValue={130} step={1} />,
  );

  expect(getByTestId('range-slider-tracks')).toHaveStyle({ opacity: 0.4 });
});

describe('clamping', () => {
  test('the min thumb stops at the max thumb', () => {
    expect(clampRangeMin(140, 130)).toBe(130);
    expect(clampRangeMin(90, 130)).toBe(90);
    expect(clampRangeMin(90, undefined)).toBe(90);
  });

  test('the max thumb stops at the min thumb', () => {
    expect(clampRangeMax(80, 100)).toBe(100);
    expect(clampRangeMax(150, 100)).toBe(150);
    expect(clampRangeMax(150, undefined)).toBe(150);
  });
});
