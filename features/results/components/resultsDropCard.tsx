import { memo, useEffect, useRef, useState } from 'react';
import { View, Text } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withTiming,
  Easing,
  useReducedMotion,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { ConfettiBurst } from './confettiBurst';
import type { DrawResult } from '@/lib/types';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

const BALL_INTERVAL = 350;
const DROP_DURATION = 280;
const TOTAL_BALLS = 7;

interface ResultsDropCardProps {
  draw: DrawResult;
  onAnimationComplete?: () => void;
}

const DropBall = memo(function DropBall({
  value,
  variant = 'regular',
  delayMs,
  skipAnimation,
}: {
  value: number;
  variant?: 'regular' | 'strong';
  delayMs: number;
  skipAnimation: boolean;
}) {
  const { colors } = useTheme();
  const opacity = useSharedValue(skipAnimation ? 1 : 0);
  const translateY = useSharedValue(skipAnimation ? 0 : -24);

  const isStrong = variant === 'strong';

  useEffect(() => {
    if (skipAnimation) return;

    opacity.value = withDelay(
      delayMs,
      withTiming(1, { duration: DROP_DURATION, easing: Easing.out(Easing.quad) }),
    );
    translateY.value = withDelay(
      delayMs,
      withTiming(0, { duration: DROP_DURATION, easing: Easing.out(Easing.back(1.1)) }),
    );

    const timer = setTimeout(() => {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)?.catch?.(() => {});
      } catch {}
    }, delayMs + DROP_DURATION);

    return () => clearTimeout(timer);
  }, [delayMs, skipAnimation, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: isStrong ? colors.strong : colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          style={{
            fontSize: 13.5,
            fontWeight: '600',
            fontVariant: ['tabular-nums'],
            color: isStrong ? colors.strongText : colors.primaryText,
          }}
        >
          {value}
        </Text>
      </View>
    </Animated.View>
  );
});

function formatDate(isoDate: string, locale: string = 'en-GB'): string {
  const d = new Date(isoDate + 'T00:00:00');
  return d.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatPrizes(amount: number): string {
  return new Intl.NumberFormat('he-IL', {
    style: 'currency',
    currency: 'ILS',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function ResultsDropCard({ draw, onAnimationComplete }: ResultsDropCardProps) {
  const { colors } = useTheme();
  const { t, dateLocale } = useTranslation();
  const reduceMotion = useReducedMotion();
  const skipAnimation = !!reduceMotion;
  const completeFired = useRef(false);
  const [confettiTriggered, setConfettiTriggered] = useState(false);

  const confettiDelay = (TOTAL_BALLS - 1) * BALL_INTERVAL + DROP_DURATION;

  useEffect(() => {
    if (skipAnimation) {
      if (!completeFired.current) {
        completeFired.current = true;
        onAnimationComplete?.();
      }
      return;
    }

    const timer = setTimeout(() => {
      setConfettiTriggered(true);
      if (!completeFired.current) {
        completeFired.current = true;
        onAnimationComplete?.();
      }
    }, confettiDelay);

    return () => {
      clearTimeout(timer);
      if (!completeFired.current) {
        completeFired.current = true;
        onAnimationComplete?.();
      }
    };
  }, [skipAnimation, confettiDelay, onAnimationComplete]);

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 16,
        marginBottom: 10,
        overflow: 'visible',
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Text
          style={{
            fontWeight: '600',
            fontSize: 14.5,
            fontVariant: ['tabular-nums'],
            color: colors.text,
          }}
        >
          {t('common.drawNumber', { number: draw.drawNumber })}
        </Text>
        <Text style={{ fontSize: 13, color: colors.textSecondary, fontVariant: ['tabular-nums'] }}>
          {formatDate(draw.date, dateLocale)}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', direction: 'ltr', alignItems: 'center', gap: 6, flexWrap: 'wrap', position: 'relative' }}>
        {draw.numbers.map((n, i) => (
          <DropBall key={n} value={n} delayMs={i * BALL_INTERVAL} skipAnimation={skipAnimation} />
        ))}
        <View
          style={{
            width: 3,
            height: 3,
            borderRadius: 1.5,
            backgroundColor: colors.textMuted,
            marginHorizontal: 2,
          }}
        />
        <DropBall
          value={draw.strongNumber}
          variant="strong"
          delayMs={6 * BALL_INTERVAL}
          skipAnimation={skipAnimation}
        />
        {!skipAnimation && <ConfettiBurst trigger={confettiTriggered} />}
      </View>

      {draw.totalPrizes > 0 && (
        <Text
          style={{
            fontSize: 12.5,
            color: colors.textSecondary,
            fontVariant: ['tabular-nums'],
            marginTop: 12,
          }}
        >
          {t('results.totalPrizes', { amount: formatPrizes(draw.totalPrizes) })}
        </Text>
      )}
    </View>
  );
}
