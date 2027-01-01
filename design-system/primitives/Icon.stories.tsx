import { StyleSheet, View } from 'react-native';
import { icons } from '../index';
import { useTheme } from '../theme/ThemeProvider';
import { spacing } from '../tokens';
import { story } from '../stories/storyDecorator';
import { Icon } from './Icon';
import { Text } from './Text';

export default {
  title: 'Primitives/Icon',
  component: Icon,
};

const Sizes = () => (
  <>
    <Icon icon={icons.Star} size="sm" />
    <Icon icon={icons.Star} size="md" />
    <Icon icon={icons.Star} size="lg" />
    <Text variant="caption" tone="secondary">
      sm 16 / md 20 / lg 24
    </Text>
  </>
);
export const AllSizes = story(Sizes);
export const AllSizesDark = story(Sizes, 'dark');

const Tones = () => {
  const theme = useTheme();
  return (
    <>
      <Icon icon={icons.Bell} tone="default" />
      <Icon icon={icons.Bell} tone="secondary" />
      <Icon icon={icons.Bell} tone="danger" />
      <Icon icon={icons.Bell} tone="success" />
      <Icon icon={icons.Bell} tone="accent" />
      <View style={[styles.swatch, { backgroundColor: theme.colors.primary }]}>
        <Icon icon={icons.Bell} tone="onPrimary" />
      </View>
    </>
  );
};
export const AllTones = story(Tones);
export const AllTonesDark = story(Tones, 'dark');
export const AllTonesDarkRtl = story(Tones, 'dark', 'rtl');

const Directional = () => (
  <>
    <Icon icon={icons.ChevronRight} directional size="lg" />
    <Icon icon={icons.Check} size="lg" />
    <Text variant="caption" tone="secondary">
      directional chevron mirrors in RTL; check does not
    </Text>
  </>
);
export const DirectionalLtr = story(Directional);
export const DirectionalRtl = story(Directional, 'light', 'rtl');
export const DirectionalDarkRtl = story(Directional, 'dark', 'rtl');

const styles = StyleSheet.create({
  swatch: {
    padding: spacing.sm,
    borderRadius: 8,
  },
});
