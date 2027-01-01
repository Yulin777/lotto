import React from 'react';
import { render } from '@testing-library/react-native';
import { RangeSlider, Slider, ThemeProvider } from '@/design-system';
import { GuruFilterCards } from './guruFilterCards';
import { useUIStore } from '@/features/ui/uiStore';

beforeEach(() => {
  useUIStore.setState({ language: 'en' });
});

// The catalogue used to render one `FilterSlider` with an `isDual` flag. #102
// split that component into `Slider` and `RangeSlider`, so this pins the three
// call sites to the components that replaced them (#96).
test('renders two single sliders and one range slider', async () => {
  // DS Slider/RangeSlider/Toggle (DS-8) read the DS ThemeProvider the
  // app root supplies; bare renders need it wrapped here.
  const { UNSAFE_getAllByType } = await render(
    <ThemeProvider mode="light" onModeChange={jest.fn()}>
      <GuruFilterCards />
    </ThemeProvider>,
  );

  expect(UNSAFE_getAllByType(Slider)).toHaveLength(2);
  expect(UNSAFE_getAllByType(RangeSlider)).toHaveLength(1);
});
