import { useMemo, type ReactNode } from 'react';
import {
  StyleSheet,
  Switch,
  View,
  type ColorValue,
  type StyleProp,
} from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { spacing } from '../tokens';
import {
  DISABLED_OPACITY,
  MIN_TOUCH_TARGET,
  assertAccessibleName,
} from './buttonVariants';
import { ROW_STYLE_CLAMP, type RowLayoutStyle } from './layoutStyle';
import { Text } from './Text';

// react-native-web's Switch reads the on-state thumb from the
// web-only `activeThumbColor` (default teal #009688) and only
// uses `thumbColor` when off; RN's own types do not declare it.
// Augmenting here keeps the prop typed at the one call site that
// needs it; native ignores the unknown prop, as Android/web
// ignore `ios_backgroundColor` below.
declare module 'react-native' {
  interface SwitchProps {
    activeThumbColor?: ColorValue;
  }
}

export interface SwitchRowProps {
  /** Visible label (body step); also the switch's accessible name
   * unless `accessibilityLabel` overrides it (profile passes a
   * "toggle notifications" verb phrase). */
  label: string;
  /** Optional second line (bodySm, secondary tone). */
  description?: string;
  /** Leading slot composition, e.g. a Bell Icon. */
  leading?: ReactNode;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  /** Layout only; row arrangement is owned — see layoutStyle.ts. */
  style?: StyleProp<RowLayoutStyle>;
}

/**
 * DS SwitchRow primitive (DS-8, #216): label + description +
 * leading slot with the platform RN Switch trailing — the profile
 * notifications pattern. Switch styling is token-only in both
 * schemes: track `border` off / `primary` on, thumb `surface`
 * in both states (`thumbColor` off, web-only `activeThumbColor`
 * on — without the latter react-native-web renders its default
 * teal on-thumb, caught by the #282 rows baselines), iOS
 * off-track background `border` (without it iOS shows its
 * default gray, which is neither scheme's token).
 *
 * The row itself is not pressable: the Switch is the one control
 * (switch role, checked/disabled state derived from props), so a
 * tap can never toggle twice through a nested pressable. The row
 * floor is 44pt; the native switch target is platform-sized.
 * Disabled dims the whole row (`DISABLED_OPACITY`, as ListRow/
 * Toggle/SegmentedControl), not just the native Switch.
 * For the compact filter toggle that ships with the sliders, see
 * Toggle — two switch visuals coexist until a migration unifies
 * them deliberately.
 *
 * Boundary contrast (WCAG 1.4.11): the off track `border` on a
 * `surface` row (and the `surface` thumb on that track) is
 * 1.34:1 light / 1.28:1 dark — well under 3:1; the on track
 * `primary` is 5.31/3.44:1. These are profile's verbatim tokens,
 * kept profile-verbatim on adoption rather than silently
 * retokened in a new primitive (the Button-secondary precedent
 * in buttonVariants.ts): the label + thumb position identify
 * the control, and a stronger off token changes the shipped
 * profile look. Accepted pending Ivan's decision on #216 —
 * retoken here and in the spec's contrast pin if he prefers a
 * >=3:1 off boundary over profile parity.
 */
export function SwitchRow({
  label,
  description,
  leading,
  value,
  onValueChange,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
}: SwitchRowProps) {
  const theme = useTheme();
  assertAccessibleName(accessibilityLabel ?? label, 'SwitchRow');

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
          direction: theme.direction,
          opacity: disabled ? DISABLED_OPACITY : 1,
        },
      }),
    [theme.direction, disabled],
  );

  return (
    <View testID={testID} style={[style, themed.row]}>
      {leading}
      <View style={styles.textColumn}>
        <Text variant="body">{label}</Text>
        {description !== undefined ? (
          <Text variant="bodySm" tone="secondary">
            {description}
          </Text>
        ) : null}
      </View>
      <Switch
        testID={testID ? `${testID}-switch` : undefined}
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
        thumbColor={theme.colors.surface}
        activeThumbColor={theme.colors.surface}
        ios_backgroundColor={theme.colors.border}
        accessibilityRole="switch"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ checked: value, disabled }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  textColumn: { flex: 1, minWidth: 0 },
});
