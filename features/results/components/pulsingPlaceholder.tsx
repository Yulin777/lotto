import { useEffect } from 'react';
import { View, Text } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  cancelAnimation,
  useReducedMotion,
} from 'react-native-reanimated';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

function PlaceholderBall({ variant = 'regular' }: { variant?: 'regular' | 'strong' }) {
  const { colors } = useTheme();
  const isStrong = variant === 'strong';

  return (
    <View
      style={{
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: isStrong ? colors.strongSubtle : colors.surfaceSecondary,
        borderWidth: 1,
        borderColor: isStrong ? colors.strong : colors.border,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          fontSize: 14,
          fontWeight: '600',
          color: isStrong ? colors.strong : colors.textMuted,
        }}
      >
        ?
      </Text>
    </View>
  );
}

export function PulsingPlaceholder({ testID = 'pulsing-placeholder' }: { testID?: string }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    if (!reduceMotion) {
      opacity.value = withRepeat(withTiming(1, { duration: 750 }), -1, true);
    } else {
      opacity.value = 1;
    }
    return () => {
      cancelAnimation(opacity);
      opacity.value = 1;
    };
  }, [reduceMotion, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const circles = (
    <View style={{ flexDirection: 'row', direction: 'ltr', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <PlaceholderBall key={i} />
      ))}
      <View style={{ width: 6 }} />
      <PlaceholderBall variant="strong" />
    </View>
  );

  return (
    <View
      testID={testID}
      style={{
        backgroundColor: colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 18,
        marginBottom: 12,
        alignItems: 'center',
      }}
    >
      {reduceMotion ? circles : <Animated.View style={animatedStyle}>{circles}</Animated.View>}
      <Text style={{ fontSize: 13.5, fontWeight: '500', color: colors.textSecondary, marginTop: 12 }}>
        {t('results.comingSoon')}
      </Text>
    </View>
  );
}
