import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { spacing } from '../tokens';
import { story } from '../stories/storyDecorator';
import { Text, type TextTone, type TextVariant } from './Text';

export default {
  title: 'Primitives/Text',
  component: Text,
};

const VARIANTS: TextVariant[] = [
  'display',
  'title',
  'heading',
  'body',
  'bodySm',
  'captionSm',
  'caption',
  'overline',
];

const AllVariants = () => (
  <>
    {VARIANTS.map((variant) => (
      <Text key={variant} variant={variant}>
        {variant} — המספר החזק 123
      </Text>
    ))}
  </>
);
export const Variants = story(AllVariants);
export const VariantsDark = story(AllVariants, 'dark');
export const VariantsDarkRtl = story(AllVariants, 'dark', 'rtl');

const TONES: TextTone[] = ['default', 'secondary', 'danger', 'success', 'accent'];

const AllTones = () => {
  const theme = useTheme();
  return (
    <>
      {TONES.map((tone) => (
        <Text key={tone} tone={tone}>
          tone={tone}
        </Text>
      ))}
      <View style={[styles.swatch, { backgroundColor: theme.colors.primary }]}>
        <Text tone="onPrimary">tone=onPrimary (on primary fill)</Text>
      </View>
      <Text variant="caption" tone="secondary">
        No muted tone: textMuted fails AA (see tone.ts). success is large/status only in light.
      </Text>
    </>
  );
};
export const Tones = story(AllTones);
export const TonesDark = story(AllTones, 'dark');
export const TonesDarkRtl = story(AllTones, 'dark', 'rtl');

const Alignment = () => (
  <>
    <Text align="start">align=start (default)</Text>
    <Text align="center">align=center</Text>
    <Text align="end">align=end</Text>
  </>
);
export const AlignLtr = story(Alignment);
export const AlignRtl = story(Alignment, 'light', 'rtl');
export const AlignDarkRtl = story(Alignment, 'dark', 'rtl');

const Composition = () => (
  <>
    <Text variant="heading">
      Heading with <Text>nested inheriting heading</Text>
    </Text>
    <Text variant="body">
      Outer body with <Text variant="bodySm" tone="secondary">nested caption</Text> and{' '}
      <Text tone="danger">danger</Text> inline.
    </Text>
  </>
);
export const Nested = story(Composition);
export const NestedDarkRtl = story(Composition, 'dark', 'rtl');

const styles = StyleSheet.create({
  swatch: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 8,
  },
});
