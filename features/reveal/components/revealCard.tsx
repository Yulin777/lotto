import { useEffect, useRef, useCallback, memo } from 'react';
import { View, Text, useColorScheme, AccessibilityInfo } from 'react-native';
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

// Timing constants (ms)
const T = {
  EXPAND: 300,
  NUMBER: 500,
  PAUSE: 800,
  STRONG: 500,
  SUMMARY: 400,
} as const;

const COLORS = {
  match: '#22C55E',
  miss: '#9CA3AF',
  strong: '#F59E0B',
  strongDark: '#FBBF24',
  white: '#FFFFFF',
};

interface RevealCardProps {
  set: LottoSet;
  match: Match;
  onComplete: (setId: string, matchId: string) => void;
}

/**
 * Animated reveal card that choreographs number-by-number match reveal.
 * This component must be keyed by `${set.id}-${match.id}` to ensure
 * fresh mount for each reveal (shared values + timers are fire-once).
 */
export function RevealCard({ set, match, onComplete }: RevealCardProps) {
  const isDark = useColorScheme() === 'dark';
  const reduceMotion = useReducedMotion();
  const completeCalled = useRef(false);

  // The 6 numbers to reveal (bestCombination for systematic, first 6 for standard)
  const numbers = match.bestCombination ?? set.numbers.slice(0, 6);
  const matchedSet = new Set(match.matchedNumbers);

  // Card-level shared values (fixed count — no hooks-in-loop)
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

  // Schedule card-level animations + haptics/a11y via timers
  useEffect(() => {
    if (reduceMotion) {
      fireComplete();
      return;
    }

    const timers: ReturnType<typeof setTimeout>[] = [];

    // Step 1: Card fades in
    cardOpacity.value = withTiming(1, { duration: T.EXPAND });
    let t = T.EXPAND;

    // Steps 2-3 are handled by each NumberBall's own useEffect

    // Step 3: Dramatic pause starts after all numbers
    t += numbers.length * T.NUMBER;
    t += T.PAUSE;

    // Step 4: Strong number
    const strongDelay = t;
    strongOpacity.value = withDelay(strongDelay, withTiming(1, { duration: T.STRONG * 0.6 }));
    strongScale.value = withDelay(strongDelay, withTiming(1, { duration: T.STRONG * 0.6 }));

    timers.push(setTimeout(() => {
      if (match.strongMatched) {
        try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); } catch {}
        AccessibilityInfo.announceForAccessibility?.('Strong number, match!');
      } else {
        try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
        AccessibilityInfo.announceForAccessibility?.('Strong number, miss');
      }
    }, strongDelay));

    t += T.STRONG;

    // Step 5: Summary fades in
    summaryOpacity.value = withDelay(t, withTiming(1, { duration: T.SUMMARY }));
    t += T.SUMMARY;

    // Fire completion after all animations
    timers.push(setTimeout(() => {
      fireComplete();
    }, t));

    return () => {
      for (const id of timers) clearTimeout(id);
      // If unmounting before completion, still fire onComplete
      // so revealingSetId resets and cards un-dim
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

  const strongColor = match.strongMatched
    ? (isDark ? COLORS.strongDark : COLORS.strong)
    : COLORS.miss;

  const isQuickPick = set.source === 'quick_pick';

  return (
    <Animated.View testID="reveal-card" style={cardStyle}>
      <View
        style={{
          flexDirection: 'row',
          overflow: 'hidden',
          borderRadius: 16,
          backgroundColor: isDark ? '#1C1C24' : '#FFFFFF',
          ...(isDark
            ? { borderWidth: 1, borderColor: '#2D2D3A' }
            : { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }),
        }}
      >
        {/* Left accent stripe */}
        <View style={{ width: 4, backgroundColor: isQuickPick ? '#DC2626' : COLORS.miss }} />

        {/* Card content */}
        <View style={{ flex: 1, padding: 16 }}>
          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#9CA3AF' : '#6B7280' }}>
              {isQuickPick ? 'Quick Pick' : set.source === 'smart_pick' ? 'Guru Pick' : 'Manual'}
            </Text>
            <Text style={{ fontSize: 12, color: isDark ? '#9CA3AF' : '#6B7280' }}>
              Draw #{match.drawNumber}
            </Text>
          </View>

          {/* Number circles */}
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            {numbers.map((num, i) => (
              <NumberBall
                key={`${num}-${i}`}
                number={num}
                isMatch={matchedSet.has(num)}
                delayMs={T.EXPAND + i * T.NUMBER}
                skipAnimation={!!reduceMotion}
              />
            ))}

            <View style={{ width: 8 }} />

            {/* Strong number */}
            <Animated.View
              style={[
                strongAnimStyle,
                {
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  backgroundColor: strongColor,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
              ]}
            >
              <Text style={{ fontFamily: 'Courier', fontWeight: '600', fontSize: 12, color: COLORS.white }}>
                {set.strongNumber}
              </Text>
            </Animated.View>
          </View>

          {/* Results summary */}
          <Animated.View style={[summaryAnimStyle, { marginTop: 12, alignItems: 'center' }]}>
            <Text
              testID="reveal-summary"
              style={{
                fontSize: 16,
                fontWeight: '700',
                color: isDark ? '#F0F0F5' : '#1A1A2E',
                textAlign: 'center',
              }}
            >
              {percentileText}
            </Text>
          </Animated.View>
        </View>
      </View>
    </Animated.View>
  );
}

/**
 * Individual number ball with its own animation hooks.
 * Each ball owns its shared values — avoids hooks-in-loop violation.
 */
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
  const color = isMatch ? COLORS.match : COLORS.miss;
  const opacity = useSharedValue(skipAnimation ? 1 : 0);
  const scale = useSharedValue(skipAnimation ? 1 : 0.5);

  useEffect(() => {
    if (skipAnimation) return;

    const timer = setTimeout(() => {
      if (isMatch) {
        try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}
        AccessibilityInfo.announceForAccessibility?.(`Number ${number}, match!`);
      } else {
        AccessibilityInfo.announceForAccessibility?.(`Number ${number}, miss`);
      }
    }, delayMs);

    opacity.value = withDelay(delayMs, withTiming(1, { duration: T.NUMBER * 0.6 }));
    scale.value = withDelay(delayMs, withTiming(1, { duration: T.NUMBER * 0.6 }));

    return () => clearTimeout(timer);
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[
        style,
        {
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        },
      ]}
    >
      <Text style={{ fontFamily: 'Courier', fontWeight: '600', fontSize: 12, color: '#FFFFFF' }}>
        {number}
      </Text>
    </Animated.View>
  );
});

/** C(n, 6) for systematic sets. Returns undefined for standard (6) sets. */
function getCombinations(setSize: number): number | undefined {
  const table: Record<number, number> = { 8: 28, 10: 210, 12: 924 };
  return table[setSize];
}
