import { story } from '../stories/storyDecorator';
import { Stack } from './Stack';
import { SliderTrack } from './SliderTrack';

export default { title: 'Primitives/SliderTrack', component: SliderTrack };

const noop = () => {};
const All = () => (
  <Stack gap="md">
    <SliderTrack
      value={0.3}
      onValueChange={noop}
      min={-1}
      max={1}
      step={0.1}
      accessibilityLabel="Hot / Cold slider"
      valueAccessibilityLabel="Hot / Cold value"
      minLabel="Cold"
      maxLabel="Hot"
    />
    <SliderTrack
      value={130}
      onValueChange={noop}
      min={50}
      max={200}
      step={1}
      disabled
      accessibilityLabel="Sum range maximum slider"
      valueAccessibilityLabel="Sum range maximum value"
    />
  </Stack>
);
export const States = story(All);
export const StatesDark = story(All, 'dark');
export const StatesDarkRtl = story(All, 'dark', 'rtl');
