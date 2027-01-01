import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { spacing } from '../tokens';
import { SECTION_LABEL_STYLE_CLAMP, type SectionLabelLayoutStyle } from './layoutStyle';
import { Text } from './Text';

export interface SectionLabelProps {
  /** Optional trailing action slot (composition), e.g. a ghost Button. */
  action?: ReactNode;
  testID?: string;
  style?: StyleProp<SectionLabelLayoutStyle>;
  children: string;
}

/**
 * DS SectionLabel primitive (DS-3, #211). Fixed type step (`caption`,
 * weight 600) + `secondary` tone. No uppercase transform: meaningless
 * in Hebrew and it would silently restyle EN labels (preflight
 * default) — the `overline` step stays available via Text directly
 * where a design truly wants it.
 */
export function SectionLabel({ action, testID, style, children }: SectionLabelProps) {
  const theme = useTheme();
  const themed = useMemo(
    () =>
      StyleSheet.create({
        row: {
          ...SECTION_LABEL_STYLE_CLAMP,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing.sm,
          direction: theme.direction,
          opacity: 1,
        },
      }),
    [theme.direction],
  );
  return (
    <View testID={testID} style={[style, themed.row]}>
      <Text
        variant="caption"
        tone="secondary"
        weight="600"
        accessibilityRole="header"
        style={styles.label}
      >
        {children}
      </Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  // Label shrinks/truncates before the trailing action is squeezed.
  label: { flexShrink: 1 },
});
