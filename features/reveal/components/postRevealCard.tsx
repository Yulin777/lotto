import { View, Text, Pressable, useColorScheme } from 'react-native';
import { useRouter } from 'expo-router';
import type { LottoSet, Match } from '@/lib/types';
import { getPercentileText } from '../percentileLookup';

const COLORS = {
  match: '#22C55E',
  miss: '#9CA3AF',
  strong: '#F59E0B',
  strongDark: '#FBBF24',
  primary: '#DC2626',
  white: '#FFFFFF',
};

interface PostRevealCardProps {
  set: LottoSet;
  match: Match;
}

export function PostRevealCard({ set, match }: PostRevealCardProps) {
  const isDark = useColorScheme() === 'dark';
  const router = useRouter();

  const numbers = match.bestCombination ?? set.numbers.slice(0, 6);
  const matchedSet = new Set(match.matchedNumbers);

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
  const isSmartPick = set.source === 'smart_pick';

  const ctaLabel = isSmartPick ? 'Refine Your Filters' : 'Build a New Set';

  const handleCta = () => {
    router.navigate('/(tabs)');
  };

  return (
    <View testID="post-reveal-card">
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
        <View style={{ width: 4, backgroundColor: isQuickPick ? COLORS.primary : COLORS.miss }} />

        {/* Card content */}
        <View style={{ flex: 1, padding: 16 }}>
          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#9CA3AF' : '#6B7280' }}>
              {isQuickPick ? 'Quick Pick' : isSmartPick ? 'Guru Pick' : 'Manual'}
            </Text>
            <Text style={{ fontSize: 12, color: isDark ? '#9CA3AF' : '#6B7280' }}>
              Draw #{match.drawNumber}
            </Text>
          </View>

          {/* Number circles — match/miss colors */}
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            {numbers.map((num, i) => {
              const isMatch = matchedSet.has(num);
              return (
                <View
                  key={`${num}-${i}`}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: isMatch ? COLORS.match : COLORS.miss,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontFamily: 'Courier', fontWeight: '600', fontSize: 12, color: COLORS.white }}>
                    {num}
                  </Text>
                </View>
              );
            })}

            <View style={{ width: 8 }} />

            {/* Strong number */}
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: strongColor,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontFamily: 'Courier', fontWeight: '600', fontSize: 12, color: COLORS.white }}>
                {set.strongNumber}
              </Text>
            </View>
          </View>

          {/* Results summary — 24px bold, surfaceElevated background */}
          <View
            style={{
              marginTop: 12,
              paddingVertical: 8,
              paddingHorizontal: 12,
              borderRadius: 8,
              backgroundColor: isDark ? '#2D2D3A' : '#F3F4F6',
              alignItems: 'center',
            }}
          >
            <Text
              testID="post-reveal-summary"
              style={{
                fontSize: 24,
                fontWeight: '700',
                color: isDark ? '#F0F0F5' : '#1A1A2E',
                textAlign: 'center',
              }}
            >
              {percentileText}
            </Text>
          </View>

          {/* CTA button */}
          <Pressable
            testID="post-reveal-cta"
            onPress={handleCta}
            accessibilityRole="button"
            style={{
              marginTop: 12,
              paddingVertical: 10,
              borderRadius: 8,
              backgroundColor: COLORS.primary,
              alignItems: 'center',
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.white }}>
              {ctaLabel}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/** C(n, 6) for systematic sets. Returns undefined for standard (6) sets. */
function getCombinations(setSize: number): number | undefined {
  const table: Record<number, number> = { 8: 28, 10: 210, 12: 924 };
  return table[setSize];
}
