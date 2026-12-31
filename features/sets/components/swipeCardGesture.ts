import { useEffect, useMemo } from 'react';
import { Dimensions, Platform, type LayoutChangeEvent } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withDelay,
  runOnJS,
  useReducedMotion,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

// Gesture, spring-in and collapse animation for SwipeCard (#112). The card component
// only composes the result; nothing here renders.

const THRESHOLD = 80;

function triggerHaptic() {
  try {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)?.catch?.(() => {});
  } catch {}
}

interface SwipeCardAnimationOptions {
  index: number;
  canSave: boolean;
  onSave: () => void;
  onDismiss: () => void;
  /** Card background behind the card while it is dragged: save on the right, dismiss on the left. */
  successColor: string;
  dangerColor: string;
}

export function useSwipeCardAnimation({
  index,
  canSave,
  onSave,
  onDismiss,
  successColor,
  dangerColor,
}: SwipeCardAnimationOptions) {
  const translateX = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  const measuredHeight = useSharedValue(0);
  const collapseProgress = useSharedValue(1);
  const isCollapsing = useSharedValue(false);
  const isDismissed = useSharedValue(false);

  const SCREEN_WIDTH = Dimensions.get('window').width;
  // Web only: gesture-handler sets `touch-action: none` on the card by default, which
  // stops the browser from scrolling the page when a touch starts on a card.
  // `pan-y` lets the browser handle vertical pans (page scroll) while horizontal
  // pans still reach the swipe gesture. Native ignores this prop.
  const webTouchAction: 'pan-y' | undefined = Platform.OS === 'web' ? 'pan-y' : undefined;

  // Nudge the first card so it is obvious it can be swiped.
  useEffect(() => {
    if (index !== 0 || reduceMotion) return;
    translateX.value = withDelay(
      600,
      withSequence(
        withTiming(26, { duration: 280 }),
        withTiming(-16, { duration: 220 }),
        withTiming(0, { duration: 180 }),
      ),
    );
  }, [index, reduceMotion, translateX]);

  const handleLayout = (e: LayoutChangeEvent) => {
    // Only record the natural height while the card is not collapsing.
    if (!isCollapsing.value) {
      measuredHeight.value = e.nativeEvent.layout.height;
    }
  };

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-12, 12])
        .onUpdate((e) => {
          'worklet';
          if (isDismissed.value) return;
          translateX.value = e.translationX;
        })
        .onEnd((e) => {
          'worklet';
          if (isDismissed.value) return;
          if (e.translationX > THRESHOLD && canSave) {
            isDismissed.value = true;
            runOnJS(triggerHaptic)();
            translateX.value = withTiming(
              SCREEN_WIDTH,
              { duration: reduceMotion ? 0 : 200 },
              (finished) => {
                if (!finished) return;
                if (reduceMotion || measuredHeight.value <= 0) {
                  runOnJS(onSave)();
                  return;
                }
                isCollapsing.value = true;
                collapseProgress.value = withTiming(
                  0,
                  { duration: 200, easing: Easing.out(Easing.cubic) },
                  (collapseFinished) => {
                    if (collapseFinished) runOnJS(onSave)();
                  },
                );
              },
            );
          } else if (e.translationX < -THRESHOLD) {
            isDismissed.value = true;
            translateX.value = withTiming(
              -SCREEN_WIDTH,
              { duration: reduceMotion ? 0 : 200 },
              (finished) => {
                if (!finished) return;
                if (reduceMotion || measuredHeight.value <= 0) {
                  runOnJS(onDismiss)();
                  return;
                }
                isCollapsing.value = true;
                collapseProgress.value = withTiming(
                  0,
                  { duration: 200, easing: Easing.out(Easing.cubic) },
                  (collapseFinished) => {
                    if (collapseFinished) runOnJS(onDismiss)();
                  },
                );
              },
            );
          } else {
            translateX.value = withTiming(0, { duration: reduceMotion ? 0 : 150 });
          }
        }),
    [
      SCREEN_WIDTH,
      reduceMotion,
      canSave,
      translateX,
      onSave,
      onDismiss,
      isDismissed,
      isCollapsing,
      measuredHeight,
      collapseProgress,
    ],
  );

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const containerStyle = useAnimatedStyle(() => {
    if (!isCollapsing.value) {
      return { marginBottom: 10, opacity: 1 };
    }
    return {
      height: measuredHeight.value * collapseProgress.value,
      marginBottom: 10 * collapseProgress.value,
      opacity: collapseProgress.value,
    };
  });

  const bgStyle = useAnimatedStyle(() => ({
    backgroundColor:
      translateX.value > 0
        ? successColor
        : translateX.value < 0
          ? dangerColor
          : 'transparent',
  }));

  return { handleLayout, gesture, cardStyle, containerStyle, bgStyle, webTouchAction };
}
