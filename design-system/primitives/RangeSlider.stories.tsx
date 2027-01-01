import { story } from '../stories/storyDecorator';
import { Stack } from './Stack';
import { RangeSlider } from './RangeSlider';

export default { title: 'Primitives/RangeSlider', component: RangeSlider };

const noop = () => {};
const All = () => (
  <Stack gap="lg">
    <RangeSlider
      enabled
      onToggle={noop}
      label="Sum range"
      minValue={100}
      maxValue={130}
      onMinChange={noop}
      onMaxChange={noop}
      min={50}
      max={200}
      step={1}
    />
    <RangeSlider
      enabled={false}
      onToggle={noop}
      label="Sum range off"
      minValue={100}
      maxValue={130}
      onMinChange={noop}
      onMaxChange={noop}
      min={50}
      max={200}
      step={1}
    />
  </Stack>
);
export const States = story(All);
export const StatesDark = story(All, 'dark');
export const StatesDarkRtl = story(All, 'dark', 'rtl');
