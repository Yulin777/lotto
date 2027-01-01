import { story } from '../stories/storyDecorator';
import { icons } from '../index';
import { Card } from './Card';
import { Icon } from './Icon';
import { Stack } from './Stack';
import { SwitchRow } from './SwitchRow';

export default { title: 'Primitives/SwitchRow', component: SwitchRow };

const noop = () => {};
const All = () => (
  <Stack gap="md">
    <Card padding="none">
      <SwitchRow
        label="Notifications"
        leading={<Icon icon={icons.Bell} size="sm" tone="secondary" />}
        value
        onValueChange={noop}
      />
      <SwitchRow
        label="Draw reminders"
        description="Before each draw closes"
        value={false}
        onValueChange={noop}
      />
      <SwitchRow label="Unavailable" value disabled onValueChange={noop} />
    </Card>
  </Stack>
);
export const States = story(All);
export const StatesDark = story(All, 'dark');
export const StatesDarkRtl = story(All, 'dark', 'rtl');
