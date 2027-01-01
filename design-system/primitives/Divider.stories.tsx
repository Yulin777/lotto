import { story } from '../stories/storyDecorator';
import { Divider } from './Divider';
import { Row, Stack } from './Stack';
import { Text } from './Text';

export default { title: 'Primitives/Divider', component: Divider };

const All = () => (
  <Stack gap="md">
    <Text>Above</Text>
    <Divider />
    <Text>Below (horizontal)</Text>
    <Divider inset="lg" />
    <Text>Inset lg</Text>
    <Row gap="md" align="center">
      <Text>Start</Text>
      <Divider orientation="vertical" />
      <Text>End (vertical)</Text>
      <Divider orientation="vertical" inset="sm" />
      <Text>Inset</Text>
    </Row>
  </Stack>
);
export const Orientations = story(All);
export const OrientationsDark = story(All, 'dark');
export const OrientationsDarkRtl = story(All, 'dark', 'rtl');
