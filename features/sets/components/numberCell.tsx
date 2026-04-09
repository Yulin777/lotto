import { useEffect } from 'react';
import { Pressable, Text, useColorScheme } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  useReducedMotion,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { C } from '@/constants/Colors';

export interface NumberCellProps {
  value: number;
  selected?: boolean;
  disabled?: boolean;
  onPress?: (value: number) => void;
  variant?: 'regular' | 'strong';
  size?: number;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function NumberCell({
  value,
  selected = false,
  disabled = false,
  onPress,
  variant = 'regular',
  size = 44,
}: NumberCellProps) {
  const isDark = useColorScheme() === 'dark';
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) return;
    if (selected) {
      scale.value = withSequence(
        withSpring(1.05, { damping: 15, stiffness: 150 }),
        withSpring(1, { damping: 15, stiffness: 150 }),
      );
    }
  }, [selected, reduceMotion, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const isStrong = variant === 'strong';
  const accentColor = isStrong
    ? isDark ? C.strongDark : C.strong
    : isDark ? C.primaryDark : C.primary;

  const handlePress = () => {
    if (disabled && !selected) return;
    try {
      if (selected) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    } catch {
      // Haptics unavailable (web/simulator)
    }
    onPress?.(value);
  };

  return (
    <AnimatedPressable
      onPress={handlePress}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: selected
            ? accentColor
            : isDark ? C.surfaceDark : C.surface,
          borderWidth: selected ? 0 : 1,
          borderColor: selected
            ? 'transparent'
            : isStrong
              ? isDark ? C.strongDark : C.strong
              : isDark ? C.borderDark : C.border,
          ...(selected ? {
            shadowColor: accentColor,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.25,
            shadowRadius: 8,
            elevation: 4,
          } : {}),
        },
        animatedStyle,
      ]}
      hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
      accessibilityRole="button"
      accessibilityLabel={`Number ${value}${selected ? ', selected' : ''}`}
      accessibilityState={{ disabled: disabled && !selected }}
    >
      <Text
        style={{
          fontFamily: 'Courier',
          fontSize: 16,
          fontWeight: '600',
          color: selected ? '#FFFFFF' : isDark ? '#F0F0F5' : C.text,
        }}
      >
        {value}
      </Text>
    </AnimatedPressable>
  );
}
