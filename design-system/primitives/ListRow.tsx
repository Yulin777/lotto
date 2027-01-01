import { useMemo, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type StyleProp,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../tokens';
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, assertAccessibleName } from './buttonVariants';
import { ROW_STYLE_CLAMP, type RowLayoutStyle } from './layoutStyle';
import { Text } from './Text';

interface ListRowBaseProps {
  /** Visible label (body step). Also the accessible name of a
   * pressable row unless `accessibilityLabel` overrides it. */
  label: string;
  /** Optional second line (bodySm, secondary tone). */
  description?: string;
  /** Leading slot composition, e.g. an Icon or avatar tile. */
  leading?: ReactNode;
  /** Trailing slot composition, e.g. a value Text, Badge or chevron. */
  trailing?: ReactNode;
  testID?: string;
  /** Layout only; row arrangement is owned — see layoutStyle.ts. */
  style?: StyleProp<RowLayoutStyle>;
}

export type ListRowProps = ListRowBaseProps &
  (
    | {
        /** Pressable row: button role, >=44pt target, pressed fill. */
        onPress: (event: GestureResponderEvent) => void;
        disabled?: boolean;
        /** Selection state (e.g. the chosen language option); derived
         * into accessibilityState, never hand-written. */
        selected?: boolean;
        accessibilityLabel?: string;
        accessibilityHint?: string;
      }
    | {
        /** Static row: no role, no press handling. */
        onPress?: undefined;
        disabled?: undefined;
        selected?: undefined;
        accessibilityLabel?: undefined;
        accessibilityHint?: undefined;
      }
  );

/**
 * DS ListRow primitive (DS-8, #216): label + description +
 * leading/trailing-slot composition for settings/profile rows.
 * Static by default (a label/value row is text, not a control);
 * with `onPress` it becomes a button with a >=44pt target and a
 * `surfaceSecondary` pressed fill (label contrast on it is
 * 15.2:1 light / 12.0:1 dark — pressed feedback that keeps AA,
 * unlike the opacity dim Button rejects). `selected` rows also
 * rest on `surfaceSecondary`, the language-sheet pattern.
 *
 * The row owns no surface/border/padding shell: compose inside a
 * Card (profile sections) or standalone (What's-new row is a Card
 * shell around one pressable ListRow). Horizontal padding is
 * spacing.lg so a standalone row aligns with Card content; inside
 * a padded Card, pass `style` margins only — padding is clamped,
 * so the double inset is the caller's composition choice, made
 * visible by choosing Card padding="none" for row lists.
 */
export function ListRow(props: ListRowProps) {
  const { label, description, leading, trailing, testID, style } = props;
  const theme = useTheme();
  const pressable = props.onPress !== undefined;
  const disabled = pressable && props.disabled === true;
  const selected = pressable && props.selected === true;
  if (pressable) {
    assertAccessibleName(props.accessibilityLabel ?? label, 'ListRow');
  }

  const themed = useMemo(
    () =>
      StyleSheet.create({
        row: {
          ...ROW_STYLE_CLAMP,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          minHeight: MIN_TOUCH_TARGET,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm,
          borderRadius: radius.md,
          backgroundColor: selected ? theme.colors.surfaceSecondary : 'transparent',
          direction: theme.direction,
          opacity: disabled ? DISABLED_OPACITY : 1,
        },
        pressed: { backgroundColor: theme.colors.surfaceSecondary },
      }),
    [theme, selected, disabled],
  );

  const content = (
    <>
      {leading}
      <View style={styles.textColumn}>
        <Text variant="body">{label}</Text>
        {description !== undefined ? (
          <Text variant="bodySm" tone="secondary">
            {description}
          </Text>
        ) : null}
      </View>
      {trailing}
    </>
  );

  if (!pressable) {
    return (
      <View testID={testID} style={[style, themed.row]}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      onPress={props.onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? label}
      accessibilityHint={props.accessibilityHint}
      accessibilityState={{
        disabled,
        ...(props.selected !== undefined ? { selected: props.selected } : null),
      }}
      style={({ pressed }) => [
        style,
        themed.row,
        pressed && !disabled ? themed.pressed : null,
      ]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Label/description shrink and wrap before the trailing slot is
  // squeezed (large Dynamic Type, long localized labels).
  textColumn: { flex: 1, minWidth: 0 },
});
