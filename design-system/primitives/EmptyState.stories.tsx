import { story } from '../stories/storyDecorator';
import { icons } from '../index';
import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { Icon } from './Icon';
import { Stack } from './Stack';

export default { title: 'Primitives/EmptyState', component: EmptyState };

const noop = () => {};
const All = () => (
  <Stack gap="lg">
    <EmptyState
      icon={<Icon icon={icons.Bookmark} size="lg" tone="secondary" />}
      title="No saved sets"
      body="Build a set and it will show up here."
      action={<Button onPress={noop}>Build a set</Button>}
    />
    <EmptyState title="Nothing here" />
  </Stack>
);
export const Variants = story(All);
export const VariantsDark = story(All, 'dark');
export const VariantsDarkRtl = story(All, 'dark', 'rtl');
