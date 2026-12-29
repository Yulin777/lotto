import { useTranslation } from '@/lib/i18n';
import type { TranslateFn } from '@/lib/i18n';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';
import type { DrawDayPhase } from '../useDrawDayState';
import { useTheme } from '@/lib/theme';
import { useWindowDimensions } from 'react-native';
import { composeBannerText, BANNER_DOUBLE_MIN_WIDTH, type BannerJackpot } from '@/lib/jackpotFormat';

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
  /** Upcoming draw's jackpot, shown before the countdown. Null hides it. */
  jackpot?: BannerJackpot | null;
}

/** Height of the banner's own content row (excluding the status-bar inset). */
export const DRAW_DAY_BANNER_HEIGHT = 40;

export function DrawDayBanner({ phase, bannerText, jackpot = null }: DrawDayBannerProps) {
  const { colors } = useTheme();
  const { t, language } = useTranslation();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const visible = phase !== 'inactive';
  // The banner is the single owner of the top safe-area inset for the tab
  // screens (they no longer add their own top inset). When hidden it still
  // reserves `insets.top` as a theme-coloured spacer under the status bar;
  // when visible its red background extends up behind the status bar and the
  // text sits below `insets.top`.
  const hiddenHeight = insets.top;
  const visibleHeight = insets.top + DRAW_DAY_BANNER_HEIGHT;
  const opacity = useSharedValue(visible ? 1 : 0);
  const height = useSharedValue(visible ? visibleHeight : hiddenHeight);

  useEffect(() => {
    const isVisible = phase !== 'inactive';
    const targetHeight = isVisible ? visibleHeight : hiddenHeight;
    if (reduceMotion) {
      opacity.value = isVisible ? 1 : 0;
      height.value = targetHeight;
    } else {
      opacity.value = withTiming(isVisible ? 1 : 0, { duration: 240 });
      height.value = withTiming(targetHeight, { duration: 240 });
    }
  }, [phase, reduceMotion, opacity, height, visibleHeight, hiddenHeight]);

  const contentStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  const containerStyle = useAnimatedStyle(() => ({
    height: height.value,
    overflow: 'hidden' as const,
    backgroundColor: visible ? colors.primary : colors.bg,
  }));

  return (
    <Animated.View
      testID="draw-day-banner"
      style={containerStyle}
      pointerEvents={visible ? 'auto' : 'none'}
    >
      <View
        testID="draw-day-banner-content"
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingHorizontal: 16,
          paddingTop: insets.top,
          borderBottomWidth: visible ? 1 : 0,
          borderBottomColor: colors.border,
        }}
      >
        <Animated.View
          style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, contentStyle]}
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
              flexShrink: 1,
            }}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {composeBannerText(
              localizeBannerText(bannerText, t),
              phase === 'countdown' ? jackpot : null,
              language,
              width >= BANNER_DOUBLE_MIN_WIDTH,
            )}
          </Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}
