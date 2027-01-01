import { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radius, type IconSize } from '../tokens';
import type { LucideIcon } from '../icons';
import {
  BUTTON_BORDER_WIDTH,
  BUTTON_HEIGHTS,
  DISABLED_OPACITY,
  MIN_TOUCH_TARGET,
  PRESSED_SCALE,
  assertAccessibleName,
  resolveButtonVariant,
  type ButtonVariant,
} from './buttonVariants';
import { Icon } from './Icon';
import { toneColor } from './tone';

export type IconButtonVariant = ButtonVariant;
export type IconButtonSize = 'sm' | 'md' | 'lg';

/**
 * Layout escape hatch (margins, alignSelf). The >=44pt box and variant
 * visuals are omitted here and also applied after caller style at
 * runtime, so neither typing nor a cast can shrink the target or
 * recolor the variant.
 */
type IconButtonLayoutStyle = Omit<
  ViewStyle,
  | 'width'
  | 'height'
  | 'minWidth'
  | 'minHeight'
  | 'maxWidth'
  | 'maxHeight'
  | 'backgroundColor'
  | 'borderColor'
  | 'borderWidth'
  | 'opacity'
  | 'transform'
  | 'direction'
>;

export interface IconButtonProps {
  /**
   * Curated icon component (D3), rendered by the DS so size and tone
   * always match the variant: `<IconButton icon={icons.X} ... />`.
   * No `iconName` strings.
   */
  icon: LucideIcon;
  /**
   * Required, not optional: an icon-only control with no name is a
   * screen-reader dead end (#92). Enforced by the type, and empty/
   * whitespace names throw in dev.
   */
  accessibilityLabel: string;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  /** Mirror the glyph in RTL (chevrons/arrows only). */
  directional?: boolean;
  disabled?: boolean;
  loading?: boolean;
  onPress: (event: GestureResponderEvent) => void;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<IconButtonLayoutStyle>;
}

/** Square box per size; every size guarantees a >=44pt target. */
const SIZE = {
  sm: { box: BUTTON_HEIGHTS.sm, iconSize: 'md' },
  md: { box: BUTTON_HEIGHTS.md, iconSize: 'lg' },
  lg: { box: BUTTON_HEIGHTS.lg, iconSize: 'lg' },
} as const satisfies Record<IconButtonSize, { box: number; iconSize: IconSize }>;

/**
 * DS IconButton primitive (DS-2, #210). Role `button`, required label,
 * disabled/busy state, and a >=44pt target guaranteed by construction
 * (the box itself, not hitSlop) at every size. Pressed feedback is
 * scale, preserving label/glyph contrast (see buttonVariants).
 */
export function IconButton({
  icon,
  accessibilityLabel,
  variant = 'ghost',
  size = 'md',
  directional,
  disabled = false,
  loading = false,
  onPress,
  accessibilityHint,
  testID,
  style,
}: IconButtonProps) {
  const theme = useTheme();
  const palette = resolveButtonVariant(theme.colors, variant);
  const dims = SIZE[size];
  const isDisabled = disabled || loading;
  assertAccessibleName(accessibilityLabel, 'IconButton');
  const themed = useMemo(
    () =>
      StyleSheet.create({
        constraints: {
          width: dims.box,
          height: dims.box,
          minWidth: MIN_TOUCH_TARGET,
          minHeight: MIN_TOUCH_TARGET,
          // Runtime-clamp every omitted key (see Button): a cast
          // maxWidth/transform must not shrink the >=44pt box.
          maxWidth: undefined,
          maxHeight: undefined,
          transform: undefined,
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
          borderWidth: BUTTON_BORDER_WIDTH,
          direction: theme.direction,
          opacity: isDisabled ? DISABLED_OPACITY : 1,
        },
      }),
    [dims, palette, theme.direction, isDisabled],
  );
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        style,
        themed.constraints,
        pressed && !isDisabled ? styles.pressed : null,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          testID={testID ? `${testID}-spinner` : undefined}
          size="small"
          color={toneColor(theme.colors, palette.labelTone)}
        />
      ) : (
        <Icon icon={icon} size={dims.iconSize} tone={palette.labelTone} directional={directional} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: BUTTON_BORDER_WIDTH,
    borderRadius: radius.md,
  },
  pressed: {
    transform: [{ scale: PRESSED_SCALE }],
  },
});
