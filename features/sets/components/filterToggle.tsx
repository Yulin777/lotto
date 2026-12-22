import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  useReducedMotion,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/lib/theme';

interface FilterToggleProps {
  value: boolean;
  onToggle: (value: boolean) => void;
  label: string;
}

const TRACK_WIDTH = 42;
const TRACK_HEIGHT = 24;
const THUMB_SIZE = 18;
const THUMB_MARGIN = 3;
const TRAVEL = TRACK_WIDTH - THUMB_SIZE - THUMB_MARGIN * 2;

export function FilterToggle({ value, onToggle, label }: FilterToggleProps) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const offset = useSharedValue(value ? TRAVEL : 0);

  useEffect(() => {
    offset.value = reduceMotion
      ? value
        ? TRAVEL
        : 0
      : withTiming(value ? TRAVEL : 0, {
          duration: 180,
          easing: Easing.out(Easing.cubic),
        });
  }, [value, reduceMotion, offset]);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value }],
  }));

  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onToggle(!value);
      }}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
      style={{ alignSelf: 'flex-start' }}
    >
      <View
        style={{
          width: TRACK_WIDTH,
          height: TRACK_HEIGHT,
          borderRadius: TRACK_HEIGHT / 2,
          backgroundColor: value ? colors.primary : colors.surfaceSecondary,
          borderWidth: 1,
          borderColor: value ? colors.primary : colors.border,
          justifyContent: 'center',
          paddingHorizontal: THUMB_MARGIN,
          direction: 'ltr',
        }}
      >
        <Animated.View
          style={[
            {
              width: THUMB_SIZE,
              height: THUMB_SIZE,
              borderRadius: THUMB_SIZE / 2,
              backgroundColor: value ? colors.primaryText : colors.textMuted,
            },
            thumbStyle,
          ]}
        />
      </View>
    </Pressable>
  );
}
