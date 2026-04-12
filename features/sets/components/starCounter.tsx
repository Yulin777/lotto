import React from 'react';
import { Text, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  useReducedMotion,
} from 'react-native-reanimated';
import { Zap } from 'lucide-react-native';

interface StarCounterProps {
  activeCount: number;
}

const AnimatedZap = React.memo(function AnimatedZap({
  active,
  reduceMotion,
}: {
  active: boolean;
  reduceMotion: boolean;
}) {
  const scale = useSharedValue(active ? 1 : 0);

  React.useEffect(() => {
    scale.value = active
      ? reduceMotion
        ? 1
        : withSpring(1, { damping: 12, stiffness: 200 })
      : reduceMotion
        ? 0
        : withSpring(0, { damping: 12, stiffness: 200 });
  }, [active, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Zap
        size={13}
        color={active ? '#F59E0B' : '#3A3A4A'}
        fill={active ? '#F59E0B' : 'transparent'}
      />
    </Animated.View>
  );
});

export function StarCounter({ activeCount }: StarCounterProps) {
  const reduceMotion = useReducedMotion();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6 }}>
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {Array.from({ length: 11 }, (_, i) => (
          <AnimatedZap
            key={i}
            active={i < activeCount}
            reduceMotion={reduceMotion}
          />
        ))}
      </View>
      <Text style={{ color: '#6B7280', fontSize: 11.5 }}>
        {activeCount}/11
      </Text>
    </View>
  );
}
