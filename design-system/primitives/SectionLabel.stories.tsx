import { story } from '../stories/storyDecorator';
import { Button } from './Button';
import { SectionLabel } from './SectionLabel';
import { Stack } from './Stack';
import { Text } from './Text';

export default { title: 'Primitives/SectionLabel', component: SectionLabel };

const All = () => (
  <Stack gap="md">
    <SectionLabel>Recent draws</SectionLabel>
    <Text>Content under a plain label.</Text>
    <SectionLabel action={<Button variant="ghost" size="sm" onPress={() => {}}>See all</Button>}>
      My sets
    </SectionLabel>
    <Text>Content under a label with trailing action.</Text>
    <SectionLabel>הגרלות אחרונות</SectionLabel>
    <Text>Hebrew label, no uppercase transform.</Text>
  </Stack>
);
export const WithAction = story(All);
export const WithActionDark = story(All, 'dark');
export const WithActionRtl = story(All, 'light', 'rtl');
export const WithActionDarkRtl = story(All, 'dark', 'rtl');
