import { story } from '../stories/storyDecorator';
import { Stack } from './Stack';
import { Toggle } from './Toggle';

export default { title: 'Primitives/Toggle', component: Toggle };

const noop = () => {};
const All = () => (
  <Stack gap="md">
    <Toggle value onToggle={noop} label="On" />
    <Toggle value={false} onToggle={noop} label="Off" />
    <Toggle value disabled onToggle={noop} label="On disabled" />
    <Toggle value={false} disabled onToggle={noop} label="Off disabled" />
  </Stack>
);
export const States = story(All);
export const StatesDark = story(All, 'dark');
export const StatesDarkRtl = story(All, 'dark', 'rtl');
