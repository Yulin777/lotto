import { useEffect, useMemo, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  StyleSheet,
  type StyleProp,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../tokens';
import { SKELETON_STYLE_CLAMP, type SkeletonLayoutStyle } from './layoutStyle';

export type SkeletonShape = 'rect' | 'circle' | 'pill';
export type SkeletonDimension = number | `${number}%`;

export interface SkeletonProps {
  shape?: SkeletonShape;
  /** Box dims are props, not style (clamped there). Default: full
   * width, one body line tall; circle defaults square. */
  width?: SkeletonDimension;
  height?: SkeletonDimension;
  testID?: string;
  /** Layout only (alignSelf/flexShrink/position); box owned. */
  style?: StyleProp<SkeletonLayoutStyle>;
}

// Pulse range/duration carried from the app heatmap skeleton:
// visible breathing without flashing (WCAG 2.3.1 is about >3/s;
// one 1.6s cycle is far below it). Named, not magic (DS-2 pattern).
const PULSE_MIN_OPACITY = 0.35;
const PULSE_MAX_OPACITY = 0.85;
const PULSE_HALF_CYCLE_MS = 800;
const STATIC_OPACITY = 0.5;

/**
 * DS Skeleton primitive (DS-6, #215): loading placeholder in the
 * `skeleton` token. Decorative for accessibility (hidden from
 * screen readers — the screen announces loading, placeholders do
 * not). Pulse respects the OS reduced-motion setting, read live:
 * toggling it mid-load stops/starts the animation. Uses RN core
 * Animated because the DS boundary allows only react-native
 * (reanimated stays app-side).
 */
export function Skeleton({ shape = 'rect', width, height, testID, style }: SkeletonProps) {
  const theme = useTheme();
  const [reduceMotion, setReduceMotion] = useState(false);
  const [opacity] = useState(() => new Animated.Value(STATIC_OPACITY));

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion,
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      opacity.stopAnimation();
      opacity.setValue(STATIC_OPACITY);
      return;
    }
    opacity.setValue(PULSE_MIN_OPACITY);
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: PULSE_MAX_OPACITY,
          duration: PULSE_HALF_CYCLE_MS,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: PULSE_MIN_OPACITY,
          duration: PULSE_HALF_CYCLE_MS,
          useNativeDriver: true,
        }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [reduceMotion, opacity]);

  const resolvedWidth = width ?? (shape === 'circle' ? spacing.xxl : '100%');
  const resolvedHeight = height ?? (shape === 'circle' ? resolvedWidth : spacing.lg);
  const themed = useMemo(
    () =>
      StyleSheet.create({
        box: {
          ...SKELETON_STYLE_CLAMP,
          width: resolvedWidth,
          height: resolvedHeight,
          backgroundColor: theme.colors.skeleton,
          borderRadius:
            shape === 'rect' ? radius.sm : radius.pill,
          direction: theme.direction,
        },
      }),
    [theme, shape, resolvedWidth, resolvedHeight],
  );
  return (
    <Animated.View
      testID={testID}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[style, themed.box, { opacity }]}
    />
  );
}
