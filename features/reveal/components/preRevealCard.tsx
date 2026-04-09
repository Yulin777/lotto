import { useEffect } from 'react';
import { View, Text, Pressable, useColorScheme, useWindowDimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  useReducedMotion,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import type { LottoSet, Match } from '@/lib/types';

const C = {
  strong: '#F59E0B',
  strongDark: '#FBBF24',
  primary: '#DC2626',
  textMuted: '#9CA3AF',
  textSecondary: '#6B7280',
};

interface PreRevealCardProps {
  set: LottoSet;
  match: Match;
  onReveal: (setId: string, match: Match) => void;
}

export function PreRevealCard({ set, match, onReveal }: PreRevealCardProps) {
  const isDark = useColorScheme() === 'dark';
  const reduceMotion = useReducedMotion();
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = screenWidth - 32; // account for horizontal padding

  const shimmerX = useSharedValue(-60);

  useEffect(() => {
    if (!reduceMotion) {
      shimmerX.value = withRepeat(
        withTiming(cardWidth, { duration: 1500 }),
        -1,
        false,
      );
    } else {
      shimmerX.value = -60;
    }
    return () => {
      shimmerX.value = -60;
    };
  }, [reduceMotion, cardWidth]);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shimmerX.value }],
  }));

  const isQuickPick = set.source === 'quick_pick';
  const stripeColor = isQuickPick ? C.primary : C.textMuted;

  const handlePress = () => {
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
    onReveal(set.id, match);
  };

  return (
    <Pressable testID="pre-reveal-card" onPress={handlePress} accessibilityHint="Tap to reveal match results">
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
        <View style={{ width: 4, backgroundColor: stripeColor }} />

        {/* Card content */}
        <View style={{ flex: 1, padding: 16 }}>
          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#9CA3AF' : C.textSecondary }}>
              {isQuickPick ? 'Quick Pick' : set.source === 'smart_pick' ? 'Guru Pick' : 'Manual'}
            </Text>
            <Text style={{ fontSize: 12, color: isDark ? '#9CA3AF' : C.textSecondary }}>
              Draw #{match.drawNumber}
            </Text>
          </View>

          {/* Grey "?" circles */}
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            {Array.from({ length: 6 }, (_, i) => (
              <View
                key={i}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  backgroundColor: '#9CA3AF',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontFamily: 'Courier', fontWeight: '600', fontSize: 12, color: '#FFFFFF' }}>
                  ?
                </Text>
              </View>
            ))}
            <View style={{ width: 8 }} />
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: '#9CA3AF',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontFamily: 'Courier', fontWeight: '600', fontSize: 12, color: '#FFFFFF' }}>
                ?
              </Text>
            </View>
          </View>

          {/* "Tap to reveal" */}
          <Text style={{
            fontSize: 13,
            fontWeight: '600',
            color: isDark ? '#9CA3AF' : C.textSecondary,
            marginTop: 10,
            textAlign: 'center',
          }}>
            Tap to reveal
          </Text>
        </View>

        {/* Shimmer overlay */}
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
                backgroundColor: 'rgba(255,255,255,0.1)',
              },
            ]}
          />
        )}
      </View>
    </Pressable>
  );
}
