import { useMemo, type ReactElement, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type StyleProp,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { iconSizes, radius, spacing } from '../tokens';
import {
  BUTTON_BORDER_WIDTH,
  DISABLED_OPACITY,
  MIN_TOUCH_TARGET,
  PRESSED_SCALE,
  assertAccessibleName,
  isNonEmptyLabel,
} from './buttonVariants';
import { CHIP_STYLE_CLAMP, type ChipLayoutStyle } from './layoutStyle';
import { Text } from './Text';
import { LabelToneContext, type Tone } from './tone';

/**
 * Selection semantics: `button` (toggle/filter, state `selected`) or
 * `radio` (one-of-many selector such as the analytics time ranges,
 * state `checked`). The state prop is derived from `selected` either
 * way — callers never hand-write accessibilityState.
 */
export type ChipRole = 'button' | 'radio';

interface ChipBaseProps {
  /** Selected/active state; drives visuals AND accessibility state. */
  selected?: boolean;
  role?: ChipRole;
  disabled?: boolean;
  /** Icon slot composed from the curated set (D3), e.g. a Pro lock.
   * Tone defaults to the label tone via context. */
  icon?: ReactNode;
  iconPosition?: 'start' | 'end';
  onPress: (event: GestureResponderEvent) => void;
  accessibilityHint?: string;
  testID?: string;
  /** Layout only; target/visuals owned — see layoutStyle.ts. */
  style?: StyleProp<ChipLayoutStyle>;
}

export type ChipProps = ChipBaseProps &
  (
    | { children: string | number; accessibilityLabel?: string }
    | { children: ReactElement | ReactElement[]; accessibilityLabel: string }
  );

/**
 * DS Chip primitive (DS-6, #215): selectable pill for filter and
 * time-range selectors. Selected = primary fill + primaryText label
 * (5.31:1 light / 4.65:1 dark, AA); unselected = surface +
 * textSecondary (5.95/6.00:1) with a `borderStrong` edge
 * (1.59-1.79:1 on bg — same accepted boundary position as Button
 * secondary, documented in buttonVariants.ts; plain `border` at
 * 1.25/1.39:1 would be weaker than every other control edge).
 * `role="radio"` chips must sit inside a `radiogroup` container
 * the caller owns (a View with accessibilityRole="radiogroup") —
 * the DS has no group primitive yet (DS-8 segmented control). The >=44pt
 * target floor applies even though today's app chips render ~32pt —
 * migration grows the target, not the label (captionSm, D4).
 * Pressed feedback is scale, as Button (opacity breaks AA).
 */
export function Chip({
  selected = false,
  role = 'button',
  disabled = false,
  icon,
  iconPosition = 'start',
  onPress,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
  children,
}: ChipProps) {
  const theme = useTheme();
  const derivedLabel =
    typeof children === 'string' || typeof children === 'number' ? String(children) : undefined;
  const label = isNonEmptyLabel(accessibilityLabel) ? accessibilityLabel : derivedLabel;
  assertAccessibleName(label, 'Chip');
  const labelTone: Tone = selected ? 'onPrimary' : 'secondary';
  const themed = useMemo(
    () =>
      StyleSheet.create({
        constraints: {
          ...CHIP_STYLE_CLAMP,
          minHeight: MIN_TOUCH_TARGET,
          minWidth: MIN_TOUCH_TARGET,
          paddingHorizontal: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.xs,
          backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
          borderColor: selected ? theme.colors.primary : theme.colors.borderStrong,
          borderWidth: BUTTON_BORDER_WIDTH,
          borderRadius: radius.pill,
          direction: theme.direction,
          opacity: disabled ? DISABLED_OPACITY : 1,
        },
        slot: { width: iconSizes.sm, height: iconSizes.sm },
      }),
    [theme, selected, disabled],
  );
  const content =
    derivedLabel !== undefined ? (
      <Text variant="captionSm" tone={labelTone} weight={selected ? '600' : '500'} align="center">
        {derivedLabel}
      </Text>
    ) : (
      children
    );
  const slot =
    icon !== undefined ? (
      <View testID={testID ? `${testID}-slot` : undefined} style={[styles.slot, themed.slot]}>
        {icon}
      </View>
    ) : null;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={
        role === 'radio' ? { checked: selected, disabled } : { selected, disabled }
      }
      style={({ pressed }) => [
        styles.base,
        style,
        themed.constraints,
        pressed && !disabled ? styles.pressed : null,
      ]}
    >
      <LabelToneContext.Provider value={labelTone}>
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
    gap: spacing.xs,
    borderWidth: BUTTON_BORDER_WIDTH,
    borderRadius: radius.pill,
  },
  pressed: { transform: [{ scale: PRESSED_SCALE }] },
  slot: { alignItems: 'center', justifyContent: 'center' },
});
