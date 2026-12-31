import { translate } from '@/lib/i18n';
import { useEffect, useRef, useCallback, memo } from 'react';
import { View, Text, AccessibilityInfo } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import type { LottoSet, Match } from '@/lib/types';
import { getPercentileText } from '../percentileLookup';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { MAX_FONT_SCALE } from '@/lib/textScale';

const T = {
  EXPAND: 300,
  NUMBER: 500,
  PAUSE: 800,
  STRONG: 500,
  SUMMARY: 400,
} as const;

interface RevealCardProps {
  set: LottoSet;
  match: Match;
  onComplete: (setId: string, matchId: string) => void;
}

export function RevealCard({ set, match, onComplete }: RevealCardProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const completeCalled = useRef(false);

  const numbers = match.bestCombination ?? set.numbers.slice(0, 6);
  const matchedSet = new Set(match.matchedNumbers);

  const cardOpacity = useSharedValue(reduceMotion ? 1 : 0);
  const strongOpacity = useSharedValue(reduceMotion ? 1 : 0);
  const strongScale = useSharedValue(reduceMotion ? 1 : 0.5);
  const summaryOpacity = useSharedValue(reduceMotion ? 1 : 0);

  const fireComplete = useCallback(() => {
    if (!completeCalled.current) {
      completeCalled.current = true;
      onComplete(set.id, match.id);
    }
  }, [set.id, match.id, onComplete]);

  useEffect(() => {
    if (reduceMotion) {
      fireComplete();
      return;
    }

    const timers: ReturnType<typeof setTimeout>[] = [];

    cardOpacity.value = withTiming(1, { duration: T.EXPAND });
    let t = T.EXPAND;
    t += numbers.length * T.NUMBER;
    t += T.PAUSE;

    const strongDelay = t;
    strongOpacity.value = withDelay(strongDelay, withTiming(1, { duration: T.STRONG * 0.6 }));
    strongScale.value = withDelay(strongDelay, withTiming(1, { duration: T.STRONG * 0.6 }));

    timers.push(setTimeout(() => {
      if (match.strongMatched) {
        try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)?.catch?.(() => {}); } catch {}
        AccessibilityInfo.announceForAccessibility?.(translate('reveal.strongMatchA11y'));
      } else {
        try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)?.catch?.(() => {}); } catch {}
        AccessibilityInfo.announceForAccessibility?.(translate('reveal.strongMissA11y'));
      }
    }, strongDelay));

    t += T.STRONG;
    summaryOpacity.value = withDelay(t, withTiming(1, { duration: T.SUMMARY }));
    t += T.SUMMARY;

    timers.push(setTimeout(() => {
      fireComplete();
    }, t));

    return () => {
      for (const id of timers) clearTimeout(id);
      fireComplete();
    };
  }, []);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
  }));

  const strongAnimStyle = useAnimatedStyle(() => ({
    opacity: strongOpacity.value,
    transform: [{ scale: strongScale.value }],
  }));

  const summaryAnimStyle = useAnimatedStyle(() => ({
    opacity: summaryOpacity.value,
  }));

  const totalCombinations = match.bestCombination ? getCombinations(set.setSize) : undefined;
  const percentileText = getPercentileText(
    match.bestMatchCount,
    match.strongMatched,
    totalCombinations,
  );

  const isQuickPick = set.source === 'quick_pick';

  return (
    <Animated.View testID="reveal-card" style={cardStyle}>
      <View
        style={{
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
          {numbers.map((num, i) => (
            <NumberBall
              key={`${num}-${i}`}
              number={num}
              isMatch={matchedSet.has(num)}
              delayMs={T.EXPAND + i * T.NUMBER}
              skipAnimation={!!reduceMotion}
            />
          ))}

          <View style={{ width: 6 }} />

          <Animated.View
            style={[
              strongAnimStyle,
              {
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: match.strongMatched ? colors.strong : colors.surfaceSecondary,
                borderWidth: 1,
                borderColor: match.strongMatched ? colors.strong : colors.border,
                alignItems: 'center',
                justifyContent: 'center',
              },
            ]}
          >
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={{
                fontWeight: '600',
                fontSize: 13,
                fontVariant: ['tabular-nums'],
                color: match.strongMatched ? colors.strongText : colors.textMuted,
              }}
            >
              {set.strongNumber}
            </Text>
          </Animated.View>
        </View>

        <Animated.View style={[summaryAnimStyle, { marginTop: 14, alignItems: 'center' }]}>
          <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            testID="reveal-summary"
            style={{
              fontSize: 17,
              fontWeight: '600',
              color: colors.text,
              textAlign: 'center',
            }}
          >
            {percentileText}
          </Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const NumberBall = memo(function NumberBall({
  number,
  isMatch,
  delayMs,
  skipAnimation,
}: {
  number: number;
  isMatch: boolean;
  delayMs: number;
  skipAnimation: boolean;
}) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const opacity = useSharedValue(skipAnimation ? 1 : 0);
  const scale = useSharedValue(skipAnimation ? 1 : 0.5);

  useEffect(() => {
    if (skipAnimation) return;

    const timer = setTimeout(() => {
      if (isMatch) {
        try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)?.catch?.(() => {}); } catch {}
        AccessibilityInfo.announceForAccessibility?.(translate('reveal.numberMatchA11y', { number }));
      } else {
        try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)?.catch?.(() => {}); } catch {}
        AccessibilityInfo.announceForAccessibility?.(translate('reveal.numberMissA11y', { number }));
      }
    }, delayMs);

    opacity.value = withDelay(delayMs, withTiming(1, { duration: T.NUMBER * 0.6 }));
    scale.value = withDelay(delayMs, withTiming(1, { duration: T.NUMBER * 0.6 }));

    return () => clearTimeout(timer);
  }, [delayMs, isMatch, number, skipAnimation, opacity, scale]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[
        animStyle,
        {
          width: 32,
          height: 32,
          borderRadius: 16,
          backgroundColor: isMatch ? colors.success : colors.surfaceSecondary,
          borderWidth: 1,
          borderColor: isMatch ? colors.success : colors.border,
          alignItems: 'center',
          justifyContent: 'center',
        },
      ]}
    >
      <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={{
          fontWeight: '600',
          fontSize: 13,
          fontVariant: ['tabular-nums'],
          color: isMatch ? '#FFFFFF' : colors.textMuted,
        }}
      >
        {number}
      </Text>
    </Animated.View>
  );
});

function getCombinations(setSize: number): number | undefined {
  const table: Record<number, number> = { 8: 28, 10: 210, 12: 924 };
  return table[setSize];
}
