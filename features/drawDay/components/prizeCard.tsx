import { useEffect, useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTranslation, type AppLanguage } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { MAX_FONT_SCALE } from '@/lib/textScale';
import { useNow } from '@/lib/useNow';
import { formatJackpotFull, selectUpcomingJackpot } from '@/lib/jackpotFormat';
import { useJackpot } from '@/features/results/useJackpot';
import { useDraws } from '@/features/results/useDraws';
import { useSetStore } from '@/features/sets/setStore';
import { isLatestDrawMissingAfterWindow, useDrawDayState } from '../useDrawDayState';
import { localizeBannerText } from './drawDayBanner';

/** Count-up duration for the prize amount. */
export const PRIZE_COUNT_UP_MS = 1300;
const SHIMMER_SWEEP_MS = 1800;
const SHIMMER_PAUSE_MS = 4200;
const NOTCH = 18;

/** Muted gold for the prize amount, tuned for contrast on the ticket in each theme. */
export const PRIZE_GOLD = { light: '#8A6414', dark: '#D9B36A' } as const;

/** Ease-out cubic, used by the count-up. */
export function easeOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - x, 3);
}

/**
 * Counts from 0 up to the target once per mount or when the target changes.
 * Shows the target immediately when reduce-motion is on.
 */
function useCountUp(target: number, reduceMotion: boolean): number {
  const [value, setValue] = useState(reduceMotion ? target : 0);

  useEffect(() => {
    if (reduceMotion) {
      setValue(target);
      return;
    }
    let frame: number | null = null;
    let start: number | null = null;
    setValue(0);
    const tick = (now: number) => {
      if (start == null) start = now;
      const t = (now - start) / PRIZE_COUNT_UP_MS;
      if (t >= 1) {
        setValue(target);
        return;
      }
      setValue(Math.round(target * easeOutCubic(t)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      if (frame != null) cancelAnimationFrame(frame);
    };
  }, [target, reduceMotion]);

  return value;
}

/** Like formatJackpotFull, but also renders the count-up's starting 0. */
function formatCount(amount: number, language: AppLanguage): string {
  const full = Math.max(0, Math.round(amount)).toLocaleString('en-US');
  // Hebrew and Arabic write the amount before the currency; Russian and
  // English put the symbol first (#72).
  return language === 'he' || language === 'ar' ? full + ' ₪' : '₪' + full;
}

interface PrizeAmountProps {
  amount: number;
  reduceMotion: boolean;
}

/** Large gold amount with a count-up and a slow, gentle shimmer sweep. */
function PrizeAmount({ amount, reduceMotion }: PrizeAmountProps) {
  const { language, isRTL } = useTranslation();
  const { isDark } = useTheme();
  const shown = useCountUp(amount, reduceMotion);
  const [width, setWidth] = useState(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion || width === 0) {
      cancelAnimation(sweep);
      sweep.value = 0;
      return;
    }
    sweep.value = 0;
    sweep.value = withRepeat(
      withDelay(
        SHIMMER_PAUSE_MS,
        withTiming(1, { duration: SHIMMER_SWEEP_MS, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(sweep);
  }, [reduceMotion, width, sweep]);

  const band = Math.max(60, width * 0.45);
  const shimmerStyle = useAnimatedStyle(() => {
    const travel = (width + band * 2) * sweep.value - band;
    return {
      opacity: sweep.value > 0 && sweep.value < 1 ? 1 : 0,
      transform: [{ translateX: isRTL ? -travel : travel }, { rotate: '18deg' }],
    };
  });

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const gold = isDark ? PRIZE_GOLD.dark : PRIZE_GOLD.light;
  const highlight = isDark ? 'rgba(255, 244, 214, 0.28)' : 'rgba(255, 250, 230, 0.75)';

  const textStyle = {
    fontSize: 44,
    lineHeight: 52,
    fontWeight: '800' as const,
    letterSpacing: -1,
    fontVariant: ['tabular-nums' as const],
    writingDirection: 'ltr' as const,
    textAlign: 'center' as const,
  };

  return (
    <View
      onLayout={onLayout}
      style={{ alignSelf: 'center', overflow: 'hidden', maxWidth: '100%' }}
      accessible
      accessibilityRole="text"
      accessibilityLabel={formatJackpotFull(amount, language)}
    >
      <Text
        testID="prize-card-amount"
        style={[textStyle, { color: gold }]}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      >
        {formatCount(shown, language)}
      </Text>
      {!reduceMotion && width > 0 && (
        <Animated.View
          pointerEvents="none"
          testID="prize-card-shimmer"
          style={[
            // rtl-allow -- shimmer band starts at the physical left and sweeps across; decorative
            { position: 'absolute', top: -20, bottom: -20, left: 0, width: band },
            shimmerStyle,
          ]}
        >
          <LinearGradient
            colors={['rgba(255,255,255,0)', highlight, 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      )}
    </View>
  );
}

/**
 * Ticket-style upcoming-prize card at the top of the Home (Build) tab.
 * Hidden when the jackpot is missing or stale, same rule as the top banner.
 */
export function PrizeCard() {
  const { colors, isDark } = useTheme();
  const { t, language } = useTranslation();
  const reduceMotion = useReducedMotion();
  const hasSets = useSetStore((s) => s.sets.length > 0);
  const { latestDraw } = useDraws();
  const { jackpot, doubleJackpot, drawNumber } = useJackpot();
  const { phase, bannerText } = useDrawDayState(hasSets, latestDraw?.date ?? null);
  const now = useNow();

  const upcoming = selectUpcomingJackpot(
    { jackpot, doubleJackpot, drawNumber },
    latestDraw?.drawNumber ?? null,
  );
  // Like the top bar, the prize card only shows on draw days.
  // Never present a closed draw as the upcoming prize when its results are missing.
  if (!upcoming || phase === 'inactive' || isLatestDrawMissingAfterWindow(now, latestDraw?.date ?? null)) {
    return null;
  }

  const ticketBg = isDark ? '#26211C' : '#FBF3E4';
  const ticketBorder = isDark ? '#4A3D2C' : '#E6D3B4';
  const dash = isDark ? '#5A4A34' : '#D9C29C';
  const label = t('prize.firstPrizeDraw', { number: upcoming.drawNumber });
  const status = localizeBannerText(bannerText, t);

  const notch = {
    position: 'absolute' as const,
    width: NOTCH,
    height: NOTCH,
    borderRadius: NOTCH / 2,
    backgroundColor: colors.bg,
    top: -NOTCH / 2 - 1,
  };

  return (
    <View
      testID="prize-card"
      style={{
        marginHorizontal: 16,
        marginTop: 12,
        marginBottom: 4,
        borderRadius: 16,
        backgroundColor: ticketBg,
        borderWidth: 1,
        borderColor: ticketBorder,
        overflow: 'hidden',
      }}
    >
      <View style={{ alignItems: 'center', paddingTop: 16, paddingBottom: 14, paddingHorizontal: 20 }}>
        <Text
          testID="prize-card-label"
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={{
            fontSize: 12,
            fontWeight: '700',
            color: colors.textSecondary,
            textAlign: 'center',
          }}
        >
          {label}
        </Text>
        <View style={{ marginTop: 6 }}>
          <PrizeAmount amount={upcoming.jackpot} reduceMotion={reduceMotion} />
        </View>
        {upcoming.doubleJackpot != null && upcoming.doubleJackpot > 0 && (
          <Text
            testID="prize-card-double"
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={{
              marginTop: 4,
              fontSize: 14,
              fontWeight: '600',
              color: colors.text,
              fontVariant: ['tabular-nums'],
              textAlign: 'center',
            }}
          >
            {t('prize.doubleUpTo', { amount: formatJackpotFull(upcoming.doubleJackpot, language) })}
          </Text>
        )}
      </View>

      {/* Perforated tear line with ticket notches on both edges */}
      <View style={{ height: NOTCH, justifyContent: 'center' }}>
        <View
          testID="prize-card-perforation"
          style={{
            marginHorizontal: NOTCH,
            borderTopWidth: 1.5,
            borderStyle: 'dashed',
            borderColor: dash,
          }}
        />
        {/* rtl-allow -- ticket notches sit on the physical left and right edges of the card */}
        <View style={[notch, { left: -NOTCH / 2 - 1 }]} />
        {/* rtl-allow -- ticket notches sit on the physical left and right edges of the card */}
        <View style={[notch, { right: -NOTCH / 2 - 1 }]} />
      </View>

      {status ? (
        <View style={{ alignItems: 'center', paddingTop: 4, paddingBottom: 12, paddingHorizontal: 20 }}>
          <Text
            testID="prize-card-countdown"
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={{
              fontSize: 13,
              fontWeight: '600',
              color: colors.textSecondary,
              fontVariant: ['tabular-nums'],
              textAlign: 'center',
            }}
          >
            {status}
          </Text>
        </View>
      ) : (
        <View style={{ height: 6 }} />
      )}
    </View>
  );
}
