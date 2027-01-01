import { View } from 'react-native';
import { story } from '../stories/storyDecorator';
import { icons } from '../index';
import { Card } from './Card';
import { Icon } from './Icon';
import { ListRow } from './ListRow';
import { Stack } from './Stack';
import { Text } from './Text';

export default { title: 'Primitives/ListRow', component: ListRow };

const noop = () => {};
const All = () => (
  <Stack gap="md">
    <Card padding="none">
      <ListRow label="Theme" trailing={<Text variant="bodySm" tone="secondary">Dark</Text>} />
      <ListRow
        label="Language"
        description="Applies to the whole app"
        trailing={<Text variant="bodySm" tone="secondary">English</Text>}
      />
    </Card>
    <Card padding="none">
      <ListRow
        label="What's new"
        leading={<Icon icon={icons.Sparkles} size="sm" tone="secondary" />}
        trailing={<Icon icon={icons.ChevronRight} size="sm" tone="secondary" directional />}
        onPress={noop}
      />
      <ListRow label="English" selected onPress={noop} />
      <ListRow label="Unavailable" disabled onPress={noop} />
    </Card>
    <View>
      <ListRow label="Standalone pressable" onPress={noop} />
    </View>
  </Stack>
);
export const States = story(All);
export const StatesDark = story(All, 'dark');
export const StatesDarkRtl = story(All, 'dark', 'rtl');
