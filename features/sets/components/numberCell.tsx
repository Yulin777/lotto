import { useEffect } from 'react';
import { Pressable, Text, View, useColorScheme } from 'react-native';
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
        withSpring(1.1, { damping: 12, stiffness: 200 }),
        withSpring(1, { damping: 12, stiffness: 200 }),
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

  const cellBg = selected
    ? accentColor
    : isDark ? '#1C1C28' : '#FFFFFF';

  const cellBorder = selected
    ? accentColor
    : isStrong
      ? isDark ? C.strongDark : C.strong
      : isDark ? '#3A3A4A' : '#D1D5DB';

  const textColor = selected
    ? '#FFFFFF'
    : isDark ? '#F0F0F5' : '#1A1A2E';

  const dimmed = disabled && !selected;

  return (
    <Pressable
      onPress={handlePress}
      style={{ width: size, height: size }}
      hitSlop={{ top: 2, bottom: 2, left: 2, right: 2 }}
      accessibilityRole="button"
      accessibilityLabel={`Number ${value}${selected ? ', selected' : ''}`}
      accessibilityState={{ disabled: dimmed }}
    >
      <Animated.View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: cellBg,
            borderWidth: isStrong && !selected ? 2 : 1.5,
            borderColor: cellBorder,
            opacity: dimmed ? 0.4 : 1,
            ...(selected ? {
              shadowColor: accentColor,
              shadowOffset: { width: 0, height: 3 },
              shadowOpacity: 0.4,
              shadowRadius: 6,
              elevation: 6,
            } : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: isDark ? 0.3 : 0.08,
              shadowRadius: 2,
              elevation: 1,
            }),
          },
          animatedStyle,
        ]}
      >
        <Text
          style={{
            fontSize: size > 40 ? 17 : 15,
            fontWeight: '700',
            color: textColor,
            fontVariant: ['tabular-nums'],
          }}
        >
          {value}
        </Text>
      </Animated.View>
    </Pressable>
  );
}
