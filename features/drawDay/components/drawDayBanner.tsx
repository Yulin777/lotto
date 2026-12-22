import { useTranslation } from '@/lib/i18n';
import type { TranslateFn } from '@/lib/i18n';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';
import type { DrawDayPhase } from '../useDrawDayState';
import { useTheme } from '@/lib/theme';

/**
 * The draw-day hook produces English banner text (kept stable for logic/tests);
 * translate it here at render time so it follows the selected language.
 */
function localizeBannerText(text: string, t: TranslateFn): string {
  if (!text) return text;
  if (text === 'Results are in — reveal your sets') return t('drawDay.resultsReveal');
  if (text === 'Results are in — check the winning numbers') return t('drawDay.resultsCheck');
  if (text === 'Draw happening now...') return t('drawDay.happeningNow');
  const hm = text.match(/^Draw in (\d+)h (\d+)m$/);
  if (hm) return t('drawDay.inHoursMinutes', { hours: hm[1], minutes: hm[2] });
  const m = text.match(/^Draw in (\d+)m$/);
  if (m) return t('drawDay.inMinutes', { minutes: m[1] });
  return text;
}

interface DrawDayBannerProps {
  phase: DrawDayPhase;
  bannerText: string;
}

export function DrawDayBanner({ phase, bannerText }: DrawDayBannerProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(phase === 'inactive' ? 0 : 1);
  const height = useSharedValue(phase === 'inactive' ? 0 : 40);

  useEffect(() => {
    const visible = phase !== 'inactive';
    if (reduceMotion) {
      opacity.value = visible ? 1 : 0;
      height.value = visible ? 40 : 0;
    } else {
      opacity.value = withTiming(visible ? 1 : 0, { duration: 240 });
      height.value = withTiming(visible ? 40 : 0, { duration: 240 });
    }
  }, [phase, reduceMotion, opacity, height]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    height: height.value,
    overflow: 'hidden' as const,
  }));

  return (
    <Animated.View
      testID="draw-day-banner"
      style={containerStyle}
      pointerEvents={phase === 'inactive' ? 'none' : 'auto'}
    >
      <View
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingHorizontal: 16,
          backgroundColor: colors.primary,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <View
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: colors.strong,
          }}
        />
        <Text
          testID="draw-day-banner-text"
          style={{
            fontSize: 13,
            fontWeight: '600',
            color: colors.primaryText,
            letterSpacing: 0.1,
          }}
          numberOfLines={1}
        >
          {localizeBannerText(bannerText, t)}
        </Text>
      </View>
    </Animated.View>
  );
}
