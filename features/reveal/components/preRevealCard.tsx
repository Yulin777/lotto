import { useEffect } from 'react';
import { View, Text, Pressable, Platform, useWindowDimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  cancelAnimation,
  useReducedMotion,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import type { LottoSet, Match } from '@/lib/types';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { getLayoutWidth } from '@/lib/webLayout';

interface PreRevealCardProps {
  set: LottoSet;
  match: Match;
  onReveal: (setId: string, match: Match) => void;
}

export function PreRevealCard({ set, match, onReveal }: PreRevealCardProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = getLayoutWidth(screenWidth) - 32;

  const shimmerX = useSharedValue(-60);

  useEffect(() => {
    if (!reduceMotion) {
      shimmerX.value = withRepeat(withTiming(cardWidth, { duration: 1500 }), -1, false);
    } else {
      shimmerX.value = -60;
    }
    return () => {
      cancelAnimation(shimmerX);
      shimmerX.value = -60;
    };
  }, [reduceMotion, cardWidth, shimmerX]);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shimmerX.value }],
  }));

  const isQuickPick = set.source === 'quick_pick';

  const handlePress = () => {
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)?.catch?.(() => {}); } catch {}
    onReveal(set.id, match);
  };

  return (
    <Pressable
      testID="pre-reveal-card"
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={t('reveal.revealA11y', { count: match.bestMatchCount })}
      accessibilityHint={t('reveal.tapHint')}
    >
      <View
        style={{
          overflow: 'hidden',
          borderRadius: 16,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.borderStrong,
          padding: 16,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
            {isQuickPick ? t('common.quickPick') : set.source === 'smart_pick' ? t('common.guruPick') : t('common.manual')}
          </Text>
          <Text style={{ fontSize: 12, color: colors.textMuted, fontVariant: ['tabular-nums'] }}>
            {t('common.drawNumber', { number: match.drawNumber })}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', direction: 'ltr', alignItems: 'center', flexWrap: 'wrap', gap: 7 }}>
          {Array.from({ length: 6 }, (_, i) => (
            <View
              key={i}
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: colors.surfaceSecondary,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontWeight: '600', fontSize: 13, color: colors.textMuted }}>?</Text>
            </View>
          ))}
          <View style={{ width: 6 }} />
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              backgroundColor: colors.strongSubtle,
              borderWidth: 1,
              borderColor: colors.strong,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontWeight: '600', fontSize: 13, color: colors.strong }}>?</Text>
          </View>
        </View>

        <Text
          style={{
            fontSize: 13,
            fontWeight: '600',
            color: colors.text,
            marginTop: 12,
            textAlign: 'center',
          }}
        >
          {t('reveal.tapToReveal')}
        </Text>

        {!reduceMotion && (
          <Animated.View
            pointerEvents="none"
            style={[
              shimmerStyle,
              {
                position: 'absolute',
                top: 0,
                bottom: 0,
                width: 60,
                backgroundColor: 'rgba(128,128,140,0.08)',
              },
            ]}
          />
        )}
      </View>
    </Pressable>
  );
}
