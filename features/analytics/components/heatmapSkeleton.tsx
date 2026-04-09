import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';

const CIRCLES = Array.from({ length: 37 });

export function HeatmapSkeleton() {
  const opacity = useSharedValue(0.3);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;
    opacity.value = withRepeat(withTiming(0.7, { duration: 800 }), -1, true);
    return () => {
      opacity.value = 0.3;
    };
  }, [reduceMotion]);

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
              backgroundColor: '#9CA3AF',
            },
            animatedStyle,
          ]}
        />
      ))}
    </View>
  );
}
