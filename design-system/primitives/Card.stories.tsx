import { story } from '../stories/storyDecorator';
import { Card } from './Card';
import { Text } from './Text';

export default { title: 'Primitives/Card', component: Card };

const Variants = () => (
  <>
    <Card>
      <Text variant="heading">Outline (flat default, D6)</Text>
      <Text tone="secondary">Border + surface, padding lg.</Text>
    </Card>
    <Card variant="elevated">
      <Text variant="heading">Elevated (shadow opt-in)</Text>
      <Text tone="secondary">Same shell, shadow.card.</Text>
    </Card>
  </>
);
export const AllVariants = story(Variants);
export const AllVariantsDark = story(Variants, 'dark');
export const AllVariantsDarkRtl = story(Variants, 'dark', 'rtl');

const Paddings = () => (
  <>
    <Card padding="none"><Text>padding=none</Text></Card>
    <Card padding="sm"><Text>padding=sm</Text></Card>
    <Card padding="md" gap="sm">
      <Text>padding=md gap=sm</Text>
      <Text tone="secondary">Second line</Text>
    </Card>
    <Card padding="xl"><Text>padding=xl</Text></Card>
  </>
);
const Emphasis = () => (
  <>
    <Card borderTone="strong">
      <Text variant="heading">borderTone=strong</Text>
      <Text tone="secondary">Pinned/emphasis shells (borderStrong).</Text>
    </Card>
    <Card clip padding="none">
      <Text>clip: children clipped to radius (swipe shells)</Text>
    </Card>
  </>
);
export const BorderToneClip = story(Emphasis);
export const BorderToneClipDarkRtl = story(Emphasis, 'dark', 'rtl');

export const PaddingScale = story(Paddings);
export const PaddingScaleDarkRtl = story(Paddings, 'dark', 'rtl');
