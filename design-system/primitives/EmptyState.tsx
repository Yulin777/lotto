import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../tokens';
import { EMPTY_STATE_STYLE_CLAMP, type EmptyStateLayoutStyle } from './layoutStyle';
import { assertAccessibleName } from './buttonVariants';
import { Text } from './Text';
import { LabelToneContext } from './tone';

export interface EmptyStateProps {
  /** Icon slot composed from the curated set (D3), rendered in a
   * subtle circle. Decorative: the title carries the meaning. */
  icon?: ReactNode;
  title: string;
  body?: string;
  /** Action slot (composition), e.g. a primary Button. */
  action?: ReactNode;
  testID?: string;
  /** Layout only (flex/box dims); arrangement owned. */
  style?: StyleProp<EmptyStateLayoutStyle>;
}

const ICON_CIRCLE = 56;

/**
 * DS EmptyState primitive (DS-6, #215): centered icon/title/body/
 * action composition for zero-data screens. Title is a header for
 * screen-reader navigation; body is `secondary` (AA both schemes).
 * No live region: an empty state appearing after a load is page
 * content, not an alert — loading announcement belongs to the
 * screen that swapped Skeleton for this.
 */
export function EmptyState({ icon, title, body, action, testID, style }: EmptyStateProps) {
  const theme = useTheme();
  assertAccessibleName(title, 'EmptyState');
  if (body !== undefined) assertAccessibleName(body, 'EmptyState');
  const themed = useMemo(
    () =>
      StyleSheet.create({
        root: {
          ...EMPTY_STATE_STYLE_CLAMP,
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.md,
          padding: spacing.xl,
          direction: theme.direction,
          opacity: 1,
        },
        circle: {
          width: ICON_CIRCLE,
          height: ICON_CIRCLE,
          borderRadius: radius.pill,
          backgroundColor: theme.colors.surfaceSecondary,
        },
      }),
    [theme],
  );
  return (
    <View testID={testID} style={[style, themed.root]}>
      {icon !== undefined ? (
        <View
          testID={testID ? `${testID}-icon` : undefined}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[styles.circle, themed.circle]}
        >
          <LabelToneContext.Provider value="secondary">{icon}</LabelToneContext.Provider>
        </View>
      ) : null}
      <Text variant="heading" align="center" accessibilityRole="header">
        {title}
      </Text>
      {body !== undefined ? (
        <Text variant="bodySm" tone="secondary" align="center" style={styles.body}>
          {body}
        </Text>
      ) : null}
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  // Readable measure: body copy does not run edge-to-edge on tablets.
  body: { maxWidth: 320 },
});
