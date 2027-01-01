import { story } from '../stories/storyDecorator';
import { Card } from './Card';
import { Screen } from './Screen';
import { SectionLabel } from './SectionLabel';
import { Text } from './Text';

export default { title: 'Primitives/Screen', component: Screen };

const Plain = () => (
  <Screen header={<Text variant="title">Header slot</Text>} gap="md">
    <SectionLabel>Section</SectionLabel>
    <Card><Text>Screen owns safe-area + bg; content padding lg.</Text></Card>
  </Screen>
);
export const Default = story(Plain);
export const DefaultDark = story(Plain, 'dark');
export const DefaultDarkRtl = story(Plain, 'dark', 'rtl');

const Scrolling = () => (
  <Screen scroll gap="md" edges={['top']}>
    <Text variant="title">Scrollable, top edge only</Text>
    <Card><Text>One</Text></Card>
    <Card><Text>Two</Text></Card>
    <Card><Text>Three</Text></Card>
  </Screen>
);
export const Scroll = story(Scrolling);
export const ScrollDarkRtl = story(Scrolling, 'dark', 'rtl');

const Keyboard = () => (
  <Screen keyboardAvoiding gap="md">
    <Text variant="title">Keyboard avoiding</Text>
    <Card><Text>Wrapper opt-in.</Text></Card>
  </Screen>
);
export const KeyboardAvoiding = story(Keyboard);
export const KeyboardAvoidingDark = story(Keyboard, 'dark');
