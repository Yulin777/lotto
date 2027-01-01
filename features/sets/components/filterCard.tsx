import React, { useState, useEffect } from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolateColor,
  useReducedMotion,
} from 'react-native-reanimated';
import { icons } from '@/design-system';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

interface FilterCardProps {
  name: string;
  description: string;
  isActive: boolean;
  children: React.ReactNode;
}

export const FilterCard = React.memo(function FilterCard({ name, description, isActive, children }: FilterCardProps) {
  const [showTooltip, setShowTooltip] = useState(false);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const activeProgress = useSharedValue(isActive ? 1 : 0);

  useEffect(() => {
    activeProgress.value = reduceMotion
      ? isActive
        ? 1
        : 0
      : withTiming(isActive ? 1 : 0, { duration: 200 });
  }, [isActive, reduceMotion, activeProgress]);

  const inactiveBorder = colors.border;
  const activeBorder = colors.primary;

  const animatedBorderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(activeProgress.value, [0, 1], [inactiveBorder, activeBorder]),
  }));

  return (
    <Animated.View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.border,
          paddingHorizontal: 14,
          paddingVertical: 12,
          gap: 8,
        },
        animatedBorderStyle,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: isActive ? colors.accent : colors.border,
            }}
          />
          <Text
            style={{
              color: isActive ? colors.text : colors.textSecondary,
              fontSize: 13.5,
              fontWeight: isActive ? '600' : '500',
              letterSpacing: -0.1,
            }}
          >
            {name}
          </Text>
        </View>
        <Pressable
          onPress={() => setShowTooltip((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={t('guru.infoAbout', { name })}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{ padding: 2 }}
        >
          <icons.Info size={14} color={showTooltip ? colors.text : colors.textMuted} />
        </Pressable>
      </View>
      {showTooltip && (
        <Text
          style={{
            color: colors.textSecondary,
            fontSize: 12,
            lineHeight: 17,
          }}
        >
          {description}
        </Text>
      )}
      {children}
    </Animated.View>
  );
});
