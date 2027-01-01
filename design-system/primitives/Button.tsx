import { useMemo, type ReactElement, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { iconSizes, radius, spacing } from '../tokens';
import {
  BUTTON_BORDER_WIDTH,
  BUTTON_HEIGHTS,
  DISABLED_OPACITY,
  MIN_TOUCH_TARGET,
  PRESSED_SCALE,
  assertAccessibleName,
  isNonEmptyLabel,
  resolveButtonVariant,
  type ButtonVariant,
} from './buttonVariants';
import { Text, type TextVariant } from './Text';
import { LabelToneContext, toneColor } from './tone';

export type { ButtonVariant };
export type ButtonSize = 'sm' | 'md' | 'lg';

/**
 * Layout escape hatch (flex, margins, width). The >=44pt target and
 * variant visuals are non-negotiable: they are omitted here and also
 * applied after caller style at runtime, so neither typing nor a cast
 * can shrink the target or recolor the variant.
 */
type ButtonLayoutStyle = Omit<
  ViewStyle,
  | 'minHeight'
  | 'minWidth'
  | 'maxHeight'
  | 'maxWidth'
  | 'backgroundColor'
  | 'borderColor'
  | 'borderWidth'
  | 'opacity'
  | 'direction'
  | 'transform'
>;

interface ButtonBaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  /**
   * Shows a spinner in the icon slot, blocks presses, announces busy.
   * Swap the label too (e.g. "Saving…"): TalkBack largely ignores the
   * busy state, so the label change is the announcement.
   */
  loading?: boolean;
  /**
   * Icon slot, composed by the caller from the curated set:
   * `icon={<Icon icon={icons.Plus} size="sm" />}`. Tone defaults to
   * the variant's label tone via context. No `iconName` strings (D3).
   */
  icon?: ReactNode;
  /** Logical slot position; follows the injected direction. Default start. */
  iconPosition?: 'start' | 'end';
  onPress: (event: GestureResponderEvent) => void;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ButtonLayoutStyle>;
}

/**
 * Accessible name is type-enforced: string/number children become the
 * label (explicit `accessibilityLabel` may override); composed element
 * children must carry an explicit label, or the button is a
 * screen-reader dead end (#92). Empty/whitespace names throw in dev.
 */
export type ButtonProps = ButtonBaseProps &
  (
    | { children: string | number; accessibilityLabel?: string }
    | { children: ReactElement | ReactElement[]; accessibilityLabel: string }
  );

const SIZE = {
  sm: { minHeight: BUTTON_HEIGHTS.sm, paddingHorizontal: spacing.md, textVariant: 'bodySm', slot: iconSizes.sm },
  md: { minHeight: BUTTON_HEIGHTS.md, paddingHorizontal: spacing.lg, textVariant: 'body', slot: iconSizes.md },
  lg: { minHeight: BUTTON_HEIGHTS.lg, paddingHorizontal: spacing.xl, textVariant: 'heading', slot: iconSizes.md },
} as const satisfies Record<
  ButtonSize,
  { minHeight: number; paddingHorizontal: number; textVariant: TextVariant; slot: number }
>;

/**
 * DS Button primitive (DS-2, #210). a11y is built in: role `button`,
 * disabled/busy state, label derived from string/number children, and
 * a guaranteed >=44pt target at every size. Pressed feedback is scale
 * (opacity would composite the label below AA; see buttonVariants).
 */
export function Button({
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon,
  iconPosition = 'start',
  onPress,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
  children,
}: ButtonProps) {
  const theme = useTheme();
  const palette = resolveButtonVariant(theme.colors, variant);
  const dims = SIZE[size];
  const isDisabled = disabled || loading;
  const derivedLabel =
    typeof children === 'string' || typeof children === 'number' ? String(children) : undefined;
  // An explicit label that resolves empty/zero-width (e.g. t(missingKey))
  // falls back to the derived string label instead of shipping a
  // nameless control; with no derived label the guard throws in dev.
  const label = isNonEmptyLabel(accessibilityLabel) ? accessibilityLabel : derivedLabel;
  assertAccessibleName(label, 'Button');
  const themed = useMemo(
    () =>
      StyleSheet.create({
        constraints: {
          minHeight: dims.minHeight,
          minWidth: MIN_TOUCH_TARGET,
          // Clamp every omitted key at runtime too, so a cast cannot
          // shrink the target via max dims or a scale transform, or
          // restyle the variant border (#229 round 2). Pressed scale
          // is applied after this and still wins while pressed.
          maxHeight: undefined,
          maxWidth: undefined,
          transform: undefined,
          paddingHorizontal: dims.paddingHorizontal,
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
          borderWidth: BUTTON_BORDER_WIDTH,
          direction: theme.direction,
          opacity: isDisabled ? DISABLED_OPACITY : 1,
        },
        slot: { width: dims.slot, height: dims.slot },
      }),
    [dims, palette, theme.direction, isDisabled],
  );
  const content =
    derivedLabel !== undefined ? (
      <Text variant={dims.textVariant} tone={palette.labelTone} weight="600" align="center">
        {derivedLabel}
      </Text>
    ) : (
      children
    );
  // Fixed-size slot: spinner and icon occupy the same box, so entering
  // loading never shifts the label or neighbors.
  const slot =
    icon !== undefined || loading ? (
      <View testID={testID ? `${testID}-slot` : undefined} style={[styles.slot, themed.slot]}>
        {loading ? (
          <ActivityIndicator
            testID={testID ? `${testID}-spinner` : undefined}
            size="small"
            color={toneColor(theme.colors, palette.labelTone)}
          />
        ) : (
          icon
        )}
      </View>
    ) : null;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        style,
        themed.constraints,
        pressed && !isDisabled ? styles.pressed : null,
      ]}
    >
      <LabelToneContext.Provider value={palette.labelTone}>
        {iconPosition === 'start' ? slot : null}
        {content}
        {iconPosition === 'end' ? slot : null}
      </LabelToneContext.Provider>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderWidth: BUTTON_BORDER_WIDTH,
    borderRadius: radius.md,
  },
  pressed: {
    transform: [{ scale: PRESSED_SCALE }],
  },
  slot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
