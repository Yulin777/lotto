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
        size={18}
        color={active ? '#F59E0B' : '#3A3A4A'}
        fill={active ? '#F59E0B' : 'transparent'}
      />
    </Animated.View>
  );
});

export function StarCounter({ activeCount }: StarCounterProps) {
  const reduceMotion = useReducedMotion();

  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {Array.from({ length: 7 }, (_, i) => (
          <AnimatedZap
            key={i}
            active={i < activeCount}
            reduceMotion={reduceMotion}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
        <Text style={{ color: '#F0F0F5', fontWeight: '600', fontSize: 14 }}>
          {activeCount}
        </Text>
        <Text style={{ color: '#9CA3AF', fontSize: 14 }}>
          Improvements Applied
        </Text>
      </View>
    </View>
  );
}
