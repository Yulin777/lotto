import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View, type StyleProp } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';
import { motion, radius } from '../tokens';
import { assertAccessibleName } from './buttonVariants';
import { TOGGLE_STYLE_CLAMP, type ToggleLayoutStyle } from './layoutStyle';

export interface ToggleProps {
  value: boolean;
  onToggle: (value: boolean) => void;
  /** Accessible name; the toggle renders no visible label (compose
   * ListRow/SwitchRow for a labelled settings row). */
  label: string;
  disabled?: boolean;
  testID?: string;
  /** Layout only; the fixed box is owned — see layoutStyle.ts. */
  style?: StyleProp<ToggleLayoutStyle>;
}

// Adopted geometry (#140/#102 via DS-8, #216): the compact filter
// toggle that ships with Slider/RangeSlider. No spacing/radius token
// covers a 42x24 track, so the values are named here, not magic.
// hitSlop grows the 24pt track to a 44pt-tall, 54pt-wide target.
const TRACK_WIDTH = 42;
const TRACK_HEIGHT = 24;
const THUMB_SIZE = 18;
const THUMB_MARGIN = 3;
const TRAVEL = TRACK_WIDTH - THUMB_SIZE - THUMB_MARGIN * 2;
// rtl-allow -- hitSlop is symmetric (6 both sides); the track is forced LTR
const HIT_SLOP = { top: 10, bottom: 10, left: 6, right: 6 } as const;

/**
 * DS Toggle primitive (DS-8, #216): the Expert Pick filter switch,
 * adopted as-is with the sliders it enables. This is deliberately
 * NOT the settings switch — SwitchRow wraps the platform RN Switch
 * (profile pattern); Toggle is the compact custom track the filter
 * cards already ship, and unifying the two visuals is a migration
 * decision, not an adoption side effect. Haptic feedback stays
 * app-side (expo-haptics is outside the DS boundary): callers wrap
 * `onToggle` if they want it, as guruFilterCards does.
 *
 * The track is forced LTR in both directions (thumb travel is a
 * physical translateX, as adopted); the switch role/state are
 * derived from `value`, never hand-written by callers. Thumb motion
 * is `motion.base` (adopted 180ms rounded to the token) and is
 * instant under reduced motion.
 */
export function Toggle({ value, onToggle, label, disabled = false, testID, style }: ToggleProps) {
  const theme = useTheme();
  assertAccessibleName(label, 'Toggle');
  const reduceMotion = useReducedMotion();
  const offset = useSharedValue(value ? TRAVEL : 0);

  useEffect(() => {
    offset.value = reduceMotion
      ? value
        ? TRAVEL
        : 0
      : withTiming(value ? TRAVEL : 0, {
          duration: motion.base,
          easing: Easing.out(Easing.cubic),
        });
  }, [value, reduceMotion, offset]);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value }],
  }));

  const themed = useMemo(
    () =>
      StyleSheet.create({
        pressable: {
          ...TOGGLE_STYLE_CLAMP,
          alignSelf: 'flex-start',
          opacity: disabled ? 0.5 : 1,
        },
        track: {
          width: TRACK_WIDTH,
          height: TRACK_HEIGHT,
          borderRadius: radius.pill,
          backgroundColor: value ? theme.colors.primary : theme.colors.surfaceSecondary,
          borderWidth: 1,
          borderColor: value ? theme.colors.primary : theme.colors.border,
          justifyContent: 'center',
          paddingHorizontal: THUMB_MARGIN,
          direction: 'ltr',
        },
        thumb: {
          width: THUMB_SIZE,
          height: THUMB_SIZE,
          borderRadius: radius.pill,
          backgroundColor: value ? theme.colors.primaryText : theme.colors.textMuted,
        },
      }),
    [theme, value, disabled],
  );

  return (
    <Pressable
      testID={testID}
      onPress={() => onToggle(!value)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={label}
      hitSlop={HIT_SLOP}
      style={[style, themed.pressable]}
    >
      <View style={themed.track}>
        <Animated.View style={[themed.thumb, thumbStyle]} />
      </View>
    </Pressable>
  );
}
