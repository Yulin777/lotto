import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../tokens';
import { story } from '../stories/storyDecorator';
import { Row, Stack, type StackAlign, type StackJustify } from './Stack';
import { Text } from './Text';

export default { title: 'Primitives/Stack', component: Stack };

function Box({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <View style={{ backgroundColor: theme.colors.surfaceSecondary, padding: spacing.sm, borderRadius: radius.sm }}>
      <Text variant="caption">{label}</Text>
    </View>
  );
}

const Gaps = () => (
  <>
    <Stack gap="xs"><Box label="stack xs" /><Box label="b" /></Stack>
    <Stack gap="md"><Box label="stack md" /><Box label="b" /></Stack>
    <Row gap="sm"><Box label="row sm" /><Box label="b" /><Box label="c" /></Row>
    <Row gap="lg"><Box label="row lg" /><Box label="b" /></Row>
  </>
);
export const GapScale = story(Gaps);
export const GapScaleDark = story(Gaps, 'dark');
export const GapScaleRtl = story(Gaps, 'light', 'rtl');
export const GapScaleDarkRtl = story(Gaps, 'dark', 'rtl');

const ALIGNS: StackAlign[] = ['start', 'center', 'end', 'stretch', 'baseline'];
const JUSTIFIES: StackJustify[] = ['start', 'center', 'end', 'space-between', 'space-around', 'space-evenly'];
const Alignment = () => (
  <>
    {ALIGNS.map((align) => (
      <Row key={align} gap="sm" align={align}><Box label={`align=${align}`} /><Box label="x" /></Row>
    ))}
    {JUSTIFIES.map((justify) => (
      <Row key={justify} gap="sm" justify={justify}><Box label={justify} /><Box label="x" /></Row>
    ))}
    <Row gap="sm" wrap><Box label="wrap" /><Box label="a" /><Box label="b" /></Row>
  </>
);
export const AlignJustify = story(Alignment);
export const AlignJustifyDarkRtl = story(Alignment, 'dark', 'rtl');
