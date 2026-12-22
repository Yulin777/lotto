import React from 'react';
import { Text, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

interface StarCounterProps {
  activeCount: number;
}

const IndicatorDot = React.memo(function IndicatorDot({
  active,
  reduceMotion,
  activeColor,
  inactiveColor,
}: {
  active: boolean;
  reduceMotion: boolean;
  activeColor: string;
  inactiveColor: string;
}) {
  const scale = useSharedValue(active ? 1 : 0.75);

  React.useEffect(() => {
    scale.value = reduceMotion
      ? active
        ? 1
        : 0.75
      : withTiming(active ? 1 : 0.75, { duration: 160 });
  }, [active, reduceMotion, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      testID="indicator-dot"
      style={[
        {
          width: 7,
          height: 7,
          borderRadius: 3.5,
          backgroundColor: active ? activeColor : inactiveColor,
        },
        animatedStyle,
      ]}
    />
  );
});

export function StarCounter({ activeCount }: StarCounterProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 6,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {Array.from({ length: 11 }, (_, i) => (
          <IndicatorDot
            key={i}
            active={i < activeCount}
            reduceMotion={reduceMotion}
            activeColor={colors.accent}
            inactiveColor={colors.border}
          />
        ))}
      </View>
      <Text
        style={{
          color: colors.textSecondary,
          fontSize: 12,
          fontWeight: '500',
          fontVariant: ['tabular-nums'],
        }}
      >
        {t('guru.activeFilters', { count: activeCount, total: 11 })}
      </Text>
    </View>
  );
}
