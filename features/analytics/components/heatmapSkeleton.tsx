import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  cancelAnimation,
  useReducedMotion,
} from 'react-native-reanimated';
import { useTheme } from '@/lib/theme';
import { LOTTO_MAX } from '@/lib/gameConstants';

const CIRCLES = Array.from({ length: LOTTO_MAX });

export function HeatmapSkeleton() {
  const { colors } = useTheme();
  const opacity = useSharedValue(0.35);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;
    opacity.value = withRepeat(withTiming(0.85, { duration: 800 }), -1, true);
    return () => {
      cancelAnimation(opacity);
      opacity.value = 0.35;
    };
  }, [reduceMotion, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: reduceMotion ? 0.5 : opacity.value,
  }));

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
      {CIRCLES.map((_, i) => (
        <Animated.View
          key={i}
          style={[
            {
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: colors.skeleton,
            },
            animatedStyle,
          ]}
        />
      ))}
    </View>
  );
}
