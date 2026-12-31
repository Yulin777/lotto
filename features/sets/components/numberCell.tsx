import { useEffect } from 'react';
import { Pressable, Text } from 'react-native';
import { MAX_FONT_SCALE } from '@/lib/textScale';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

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
  const { colors } = useTheme();
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) return;
    if (selected) {
      scale.value = withSequence(
        withSpring(1.08, { damping: 14, stiffness: 260 }),
        withSpring(1, { damping: 14, stiffness: 260 }),
      );
    }
  }, [selected, reduceMotion, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const isStrong = variant === 'strong';

  const handlePress = () => {
    if (disabled && !selected) return;
    try {
      Haptics.impactAsync(
        selected ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium,
      )?.catch?.(() => {});
    } catch {
      // Haptics unavailable
    }
    onPress?.(value);
  };

  const cellBg = selected
    ? isStrong
      ? colors.strong
      : colors.primary
    : isStrong
      ? colors.strongSubtle
      : colors.cell;

  const cellBorder = selected
    ? isStrong
      ? colors.strong
      : colors.primary
    : isStrong
      ? colors.strong
      : colors.cellBorder;

  const textColor = selected
    ? isStrong
      ? colors.strongText
      : colors.primaryText
    : isStrong
      ? colors.strong
      : colors.cellText;

  const dimmed = disabled && !selected;

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={() => {
        if (!dimmed && !reduceMotion) {
          scale.value = withTiming(0.94, { duration: 90 });
        }
      }}
      onPressOut={() => {
        if (!dimmed && !reduceMotion) {
          scale.value = withTiming(1, { duration: 140 });
        }
      }}
      style={{ width: size, height: size }}
      hitSlop={{ top: 2, bottom: 2, left: 2, right: 2 }}
      accessibilityRole="button"
      accessibilityLabel={selected ? t('build.numberSelectedA11y', { number: value }) : t('build.numberA11y', { number: value })}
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
            borderWidth: 1,
            borderColor: cellBorder,
            opacity: dimmed ? 0.35 : 1,
          },
          animatedStyle,
        ]}
      >
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={{
            fontSize: size > 40 ? 15 : 14,
            fontWeight: selected ? '600' : '500',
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
