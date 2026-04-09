import { useEffect } from 'react';
import { View, Text, useColorScheme } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';
import { C } from '@/constants/Colors';

function PlaceholderBall({ variant = 'regular' }: { variant?: 'regular' | 'strong' }) {
  const isDark = useColorScheme() === 'dark';
  const bg = variant === 'strong'
    ? (isDark ? C.strongDark : C.strong)
    : C.miss;

  return (
    <View
      style={{
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontFamily: 'Courier', fontSize: 14, fontWeight: '600', color: '#FFFFFF' }}>
        ?
      </Text>
    </View>
  );
}

export function PulsingPlaceholder({ testID = 'pulsing-placeholder' }: { testID?: string }) {
  const isDark = useColorScheme() === 'dark';
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    if (!reduceMotion) {
      opacity.value = withRepeat(
        withTiming(1, { duration: 750 }),
        -1,
        true,
      );
    } else {
      opacity.value = 1;
    }
    return () => {
      opacity.value = 1;
    };
  }, [reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const circles = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <PlaceholderBall key={i} />
      ))}
      <View style={{ width: 8 }} />
      <PlaceholderBall variant="strong" />
    </View>
  );

  return (
    <View
      testID={testID}
      style={{
        backgroundColor: isDark ? C.surfaceDark : C.surface,
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        alignItems: 'center',
        ...(isDark
          ? { borderWidth: 1, borderColor: C.borderDark }
          : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.08,
              shadowRadius: 4,
              elevation: 2,
            }),
      }}
    >
      {reduceMotion ? (
        circles
      ) : (
        <Animated.View style={animatedStyle}>
          {circles}
        </Animated.View>
      )}
      <Text style={{
        fontSize: 14,
        fontWeight: '600',
        color: isDark ? '#9CA3AF' : C.textSecondary,
        marginTop: 12,
      }}>
        Results coming soon
      </Text>
    </View>
  );
}
