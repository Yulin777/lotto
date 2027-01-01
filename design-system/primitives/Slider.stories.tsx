import { story } from '../stories/storyDecorator';
import { Stack } from './Stack';
import { Slider } from './Slider';

export default { title: 'Primitives/Slider', component: Slider };

const noop = () => {};
const All = () => (
  <Stack gap="lg">
    <Slider
      enabled
      onToggle={noop}
      label="Hot / Cold"
      value={0.3}
      onValueChange={noop}
      minimumValue={-1}
      maximumValue={1}
      step={0.1}
      minLabel="Cold"
      maxLabel="Hot"
    />
    <Slider
      enabled={false}
      onToggle={noop}
      label="Overdue"
      value={0.5}
      onValueChange={noop}
      minimumValue={0}
      maximumValue={1}
      step={0.1}
      minLabel="Low"
      maxLabel="High"
    />
  </Stack>
);
export const States = story(All);
export const StatesDark = story(All, 'dark');
export const StatesDarkRtl = story(All, 'dark', 'rtl');
