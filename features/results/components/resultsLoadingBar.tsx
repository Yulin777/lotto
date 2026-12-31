import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

export function ResultsLoadingBar() {
  const { colors } = useTheme();
  const { t, isRTL } = useTranslation();
  // Kept in state rather than a ref: the interpolation below runs during render (#97).
  const [progress] = useState(() => new Animated.Value(0));
  const [width, setWidth] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) setReduceMotion(enabled);
    }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    progress.setValue(0);
    const animation = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1200,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: Platform.OS !== 'web',
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [progress, reduceMotion]);

  const start = -width * 0.35;
  const end = width;
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: isRTL ? [end, start] : [start, end],
  });

  return (
    <View
      testID="results-loading-bar"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('results.loading')}
      accessibilityState={{ busy: true }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{
        position: 'absolute',
        top: 0,
        // eslint-disable-next-line lotto/no-physical-direction -- bar spans both edges; the fill track is forced LTR
        left: 0,
        // eslint-disable-next-line lotto/no-physical-direction -- bar spans both edges; the fill track is forced LTR
        right: 0,
        height: 3,
        direction: 'ltr',
        overflow: 'hidden',
        zIndex: 1,
        pointerEvents: 'none',
        backgroundColor: colors.primarySubtle,
      }}
    >
      <Animated.View
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          // eslint-disable-next-line lotto/no-physical-direction -- fill starts at the physical left inside a forced-LTR track
          left: 0,
          width: reduceMotion ? '100%' : '35%',
          backgroundColor: colors.primary,
          transform: reduceMotion ? [] : [{ translateX }],
        }}
      />
    </View>
  );
}
