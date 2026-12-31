import React from 'react';
import { render } from '@testing-library/react-native';
import { GuruFilterCards } from './guruFilterCards';
import { Slider } from './slider';
import { RangeSlider } from './rangeSlider';
import { useUIStore } from '@/features/ui/uiStore';

beforeEach(() => {
  useUIStore.setState({ language: 'en' });
});

// The catalogue used to render one `FilterSlider` with an `isDual` flag. #102
// split that component into `Slider` and `RangeSlider`, so this pins the three
// call sites to the components that replaced them (#96).
test('renders two single sliders and one range slider', () => {
  const { UNSAFE_getAllByType } = render(<GuruFilterCards />);

  expect(UNSAFE_getAllByType(Slider)).toHaveLength(2);
  expect(UNSAFE_getAllByType(RangeSlider)).toHaveLength(1);
});
