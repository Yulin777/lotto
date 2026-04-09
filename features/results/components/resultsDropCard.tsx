import { memo, useEffect, useRef, useState } from 'react';
import { View, Text, useColorScheme } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { C } from '@/constants/Colors';
import { ConfettiBurst } from './confettiBurst';
import type { DrawResult } from '@/lib/types';

const BALL_INTERVAL = 400;
const DROP_DURATION = 300;
const TOTAL_BALLS = 7; // 6 regular + 1 strong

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
  const isDark = useColorScheme() === 'dark';
  const opacity = useSharedValue(skipAnimation ? 1 : 0);
  const translateY = useSharedValue(skipAnimation ? 0 : -30);

  const bg =
    variant === 'strong'
      ? isDark
        ? C.strongDark
        : C.strong
      : isDark
        ? C.primaryDark
        : C.primary;

  useEffect(() => {
    if (skipAnimation) return;

    opacity.value = withDelay(
      delayMs,
      withTiming(1, { duration: DROP_DURATION, easing: Easing.out(Easing.quad) }),
    );
    translateY.value = withDelay(
      delayMs,
      withTiming(0, { duration: DROP_DURATION, easing: Easing.out(Easing.back(1.2)) }),
    );

    const timer = setTimeout(() => {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          style={{
            fontFamily: 'Courier',
            fontSize: 14,
            fontWeight: '600',
            color: '#FFFFFF',
          }}
        >
          {value}
        </Text>
      </View>
    </Animated.View>
  );
});

function formatDate(isoDate: string): string {
  const d = new Date(isoDate + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatPrizes(amount: number): string {
  return new Intl.NumberFormat('he-IL', {
    style: 'currency',
    currency: 'ILS',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function ResultsDropCard({ draw, onAnimationComplete }: ResultsDropCardProps) {
  const isDark = useColorScheme() === 'dark';
  const reduceMotion = useReducedMotion();
  const skipAnimation = !!reduceMotion;
  const completeFired = useRef(false);
  const [confettiTriggered, setConfettiTriggered] = useState(false);

  const confettiDelay = TOTAL_BALLS * BALL_INTERVAL + DROP_DURATION;

  useEffect(() => {
    if (skipAnimation) {
      if (!completeFired.current) {
        completeFired.current = true;
        onAnimationComplete?.();
      }
      return;
    }

    const confettiTimer = setTimeout(() => {
      setConfettiTriggered(true);
    }, confettiDelay);

    const completeTimer = setTimeout(() => {
      if (!completeFired.current) {
        completeFired.current = true;
        onAnimationComplete?.();
      }
    }, confettiDelay + 1500);

    return () => {
      clearTimeout(confettiTimer);
      clearTimeout(completeTimer);
      if (!completeFired.current) {
        completeFired.current = true;
        onAnimationComplete?.();
      }
    };
  }, [skipAnimation, confettiDelay, onAnimationComplete]);

  return (
    <View
      style={{
        backgroundColor: isDark ? C.surfaceDark : C.surface,
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        overflow: 'visible',
        ...(isDark
          ? { borderWidth: 1, borderColor: C.borderDark }
          : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.08,
              shadowRadius: 4,
              elevation: 2,
            }),
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
        <Text
          style={{
            fontFamily: 'Courier',
            fontWeight: '700',
            fontSize: 16,
            color: isDark ? '#F0F0F5' : C.text,
          }}
        >
          #{draw.drawNumber}
        </Text>
        <Text style={{ fontSize: 14, color: isDark ? '#9CA3AF' : C.textSecondary }}>
          {formatDate(draw.date)}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', position: 'relative' }}>
        {draw.numbers.map((n, i) => (
          <DropBall
            key={n}
            value={n}
            delayMs={i * BALL_INTERVAL}
            skipAnimation={skipAnimation}
          />
        ))}
        <View style={{ width: 8 }} />
        <DropBall
          value={draw.strongNumber}
          variant="strong"
          delayMs={6 * BALL_INTERVAL}
          skipAnimation={skipAnimation}
        />
        {!skipAnimation && <ConfettiBurst trigger={confettiTriggered} />}
      </View>

      {draw.totalPrizes > 0 && (
        <Text style={{ fontSize: 13, color: isDark ? '#9CA3AF' : C.textSecondary, marginTop: 10 }}>
          {formatPrizes(draw.totalPrizes)}
        </Text>
      )}
    </View>
  );
}
