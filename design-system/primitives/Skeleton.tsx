import { useEffect, useMemo, useSyncExternalStore } from 'react';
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
   * width, one body line tall; circle defaults square (aspectRatio
   * when width is a percentage, so it cannot ellipse). */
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
 * One shared pulse for every Skeleton instance: a heatmap of 37
 * placeholders gets one loop and one shared AccessibilityInfo
 * subscription, and staggered mounts stay in sync. Refcounted;
 * the loop stops with the last animated instance.
 */
const sharedOpacity = new Animated.Value(PULSE_MIN_OPACITY);
let animatedInstances = 0;
let sharedLoop: Animated.CompositeAnimation | null = null;

/**
 * Shared reduced-motion flag: one AccessibilityInfo subscription
 * for every instance. An event arriving before the initial async
 * read resolves wins — the stale promise result is ignored, so a
 * toggle-on during mount cannot be overwritten back to pulsing.
 */
let reduceMotionFlag: boolean | null = null;
const flagListeners = new Set<() => void>();
let flagSubscription: { remove: () => void } | null = null;
let flagGeneration = 0;

function setReduceMotionFlag(value: boolean): void {
  if (reduceMotionFlag === value) return;
  reduceMotionFlag = value;
  flagListeners.forEach((listener) => listener());
}

function subscribeReduceMotion(listener: () => void): () => void {
  flagListeners.add(listener);
  if (flagSubscription === null) {
    const generation = ++flagGeneration;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      // Ignore the initial read if an event already settled it, or
      // if this subscription generation was torn down and replaced
      // (unmount-all + remount) before the read resolved — a stale
      // promise must not settle the fresh generation's flag.
      if (generation === flagGeneration && reduceMotionFlag === null) {
        setReduceMotionFlag(enabled);
      }
    });
    flagSubscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotionFlag,
    );
  }
  return () => {
    flagListeners.delete(listener);
    if (flagListeners.size === 0 && flagSubscription !== null) {
      flagSubscription.remove();
      flagSubscription = null;
      reduceMotionFlag = null;
      flagGeneration += 1;
    }
  };
}

function useReduceMotion(): boolean | null {
  return useSyncExternalStore(
    subscribeReduceMotion,
    () => reduceMotionFlag,
    () => null,
  );
}

function acquirePulse(): () => void {
  animatedInstances += 1;
  if (sharedLoop === null) {
    sharedOpacity.setValue(PULSE_MIN_OPACITY);
    sharedLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sharedOpacity, {
          toValue: PULSE_MAX_OPACITY,
          duration: PULSE_HALF_CYCLE_MS,
          useNativeDriver: true,
        }),
        Animated.timing(sharedOpacity, {
          toValue: PULSE_MIN_OPACITY,
          duration: PULSE_HALF_CYCLE_MS,
          useNativeDriver: true,
        }),
      ]),
    );
    sharedLoop.start();
  }
  return () => {
    animatedInstances -= 1;
    if (animatedInstances === 0 && sharedLoop !== null) {
      sharedLoop.stop();
      sharedLoop = null;
    }
  };
}

function assertDimension(value: SkeletonDimension | undefined, name: string): void {
  if (value === undefined) return;
  const numeric = typeof value === 'number' ? value : Number.parseFloat(value);
  if (!Number.isFinite(numeric) || numeric < 0) {
    const message = `Skeleton: ${name} must be a finite, non-negative dimension`;
    if (__DEV__) throw new Error(message);
    console.warn(message);
  }
}

/**
 * DS Skeleton primitive (DS-6, #215): loading placeholder in the
 * `skeleton` token. Decorative for accessibility (hidden from
 * screen readers — the screen announces loading, placeholders do
 * not). Pulse respects the OS reduced-motion setting, read live;
 * until the async read resolves the placeholder is static, so a
 * reduced-motion user never sees a mount pulse. Uses RN core
 * Animated because the DS boundary allows only react-native
 * (reanimated stays app-side).
 */
export function Skeleton({ shape = 'rect', width, height, testID, style }: SkeletonProps) {
  const theme = useTheme();
  // Tri-state: null = not yet known (static), then the OS setting.
  const reduceMotion = useReduceMotion();
  assertDimension(width, 'width');
  assertDimension(height, 'height');

  useEffect(() => {
    if (reduceMotion !== false) return;
    return acquirePulse();
  }, [reduceMotion]);

  const circleByAspect =
    shape === 'circle' &&
    ((height === undefined && typeof width === 'string') ||
      (width === undefined && typeof height === 'string'));
  const resolvedWidth =
    width ?? (circleByAspect ? undefined : shape === 'circle' ? spacing.xxl : '100%');
  const resolvedHeight =
    height ??
    (shape === 'circle' ? (circleByAspect ? undefined : resolvedWidth) : spacing.lg);
  const themed = useMemo(
    () =>
      StyleSheet.create({
        box: {
          ...SKELETON_STYLE_CLAMP,
          width: resolvedWidth,
          height: resolvedHeight,
          ...(circleByAspect ? { aspectRatio: 1 } : null),
          backgroundColor: theme.colors.skeleton,
          borderRadius: shape === 'rect' ? radius.sm : radius.pill,
          direction: theme.direction,
        },
      }),
    [theme, shape, resolvedWidth, resolvedHeight, circleByAspect],
  );
  return (
    <Animated.View
      testID={testID}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[style, themed.box, { opacity: reduceMotion === false ? sharedOpacity : STATIC_OPACITY }]}
    />
  );
}
