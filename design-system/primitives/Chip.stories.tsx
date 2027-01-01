import { story } from '../stories/storyDecorator';
import { icons } from '../index';
import { Chip } from './Chip';
import { Icon } from './Icon';
import { View } from 'react-native';
import { Row, Stack } from './Stack';

export default { title: 'Primitives/Chip', component: Chip };

const noop = () => {};
const All = () => (
  <Stack gap="md">
    <Row gap="sm" wrap>
      <Chip selected onPress={noop}>Last 30 days</Chip>
      <Chip onPress={noop}>All time</Chip>
      <Chip disabled onPress={noop}>Disabled</Chip>
      <Chip selected disabled onPress={noop}>Selected disabled</Chip>
    </Row>
    <View accessibilityRole="radiogroup" accessibilityLabel="Time range">
    <Row gap="sm" wrap>
      <Chip role="radio" selected icon={<Icon icon={icons.Lock} size="sm" />} onPress={noop}>
        Pro range
      </Chip>
      <Chip role="radio" icon={<Icon icon={icons.Lock} size="sm" />} onPress={noop}>
        Locked range
      </Chip>
    </Row>
    </View>
  </Stack>
);
export const States = story(All);
export const StatesDark = story(All, 'dark');
export const StatesDarkRtl = story(All, 'dark', 'rtl');
