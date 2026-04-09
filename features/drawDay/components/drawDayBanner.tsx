import { Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';
import { useEffect } from 'react';
import type { DrawDayPhase } from '../useDrawDayState';

interface DrawDayBannerProps {
  phase: DrawDayPhase;
  bannerText: string;
}

export function DrawDayBanner({ phase, bannerText }: DrawDayBannerProps) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(phase === 'inactive' ? 0 : 1);
  const height = useSharedValue(phase === 'inactive' ? 0 : 48);

  useEffect(() => {
    const visible = phase !== 'inactive';
    if (reduceMotion) {
      opacity.value = visible ? 1 : 0;
      height.value = visible ? 48 : 0;
    } else {
      opacity.value = withTiming(visible ? 1 : 0, { duration: 300 });
      height.value = withTiming(visible ? 48 : 0, { duration: 300 });
    }
  }, [phase, reduceMotion]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    height: height.value,
    overflow: 'hidden' as const,
  }));

  return (
    <Animated.View testID="draw-day-banner" style={containerStyle} pointerEvents={phase === 'inactive' ? 'none' : 'auto'}>
      <LinearGradient
        colors={['rgba(220,38,38,0.85)', 'rgba(245,158,11,0.85)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 16,
        }}
      >
        <Text
          testID="draw-day-banner-text"
          style={{
            fontSize: 14,
            fontWeight: '700',
            color: '#FFFFFF',
            textAlign: 'center',
          }}
          numberOfLines={1}
        >
          {bannerText}
        </Text>
      </LinearGradient>
    </Animated.View>
  );
}
