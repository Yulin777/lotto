import { View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import type { LottoSet, Match } from '@/lib/types';
import { getPercentileText } from '../percentileLookup';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

interface PostRevealCardProps {
  set: LottoSet;
  match: Match;
}

export function PostRevealCard({ set, match }: PostRevealCardProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();

  const numbers = match.bestCombination ?? set.numbers.slice(0, 6);
  const matchedSet = new Set(match.matchedNumbers);

  const totalCombinations = match.bestCombination ? getCombinations(set.setSize) : undefined;
  const percentileText = getPercentileText(
    match.bestMatchCount,
    match.strongMatched,
    totalCombinations,
  );

  const isQuickPick = set.source === 'quick_pick';
  const isSmartPick = set.source === 'smart_pick';
  const ctaLabel = isSmartPick ? t('reveal.refineFilters') : t('reveal.buildNewSet');

  return (
    <View testID="post-reveal-card">
      <View
        style={{
          borderRadius: 16,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
          padding: 16,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
            {isQuickPick ? t('common.quickPick') : isSmartPick ? t('common.guruPick') : t('common.manual')}
          </Text>
          <Text style={{ fontSize: 12, color: colors.textMuted, fontVariant: ['tabular-nums'] }}>
            {t('common.drawNumber', { number: match.drawNumber })}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', direction: 'ltr', alignItems: 'center', flexWrap: 'wrap', gap: 7 }}>
          {numbers.map((num, i) => {
            const isMatch = matchedSet.has(num);
            return (
              <View
                key={`${num}-${i}`}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: isMatch ? colors.success : colors.surfaceSecondary,
                  borderWidth: 1,
                  borderColor: isMatch ? colors.success : colors.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    fontWeight: '600',
                    fontSize: 13,
                    fontVariant: ['tabular-nums'],
                    color: isMatch ? '#FFFFFF' : colors.textMuted,
                  }}
                >
                  {num}
                </Text>
              </View>
            );
          })}

          <View style={{ width: 6 }} />

          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              backgroundColor: match.strongMatched ? colors.strong : colors.surfaceSecondary,
              borderWidth: 1,
              borderColor: match.strongMatched ? colors.strong : colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                fontWeight: '600',
                fontSize: 13,
                fontVariant: ['tabular-nums'],
                color: match.strongMatched ? colors.strongText : colors.textMuted,
              }}
            >
              {set.strongNumber}
            </Text>
          </View>
        </View>

        <View
          style={{
            marginTop: 14,
            paddingVertical: 10,
            paddingHorizontal: 12,
            borderRadius: 10,
            backgroundColor: colors.surfaceSecondary,
            alignItems: 'center',
          }}
        >
          <Text
            testID="post-reveal-summary"
            style={{
              fontSize: 20,
              fontWeight: '600',
              color: colors.text,
              textAlign: 'center',
            }}
          >
            {percentileText}
          </Text>
        </View>

        <ThemedPressable
          accessibilityLabel={ctaLabel}
          testID="post-reveal-cta"
          onPress={() => router.navigate('/(tabs)')}
          accessibilityRole="button"
          style={{
            marginTop: 12,
            paddingVertical: 11,
            borderRadius: 10,
            backgroundColor: colors.primary,
            alignItems: 'center',
          }}
        >
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.primaryText }}>
            {ctaLabel}
          </Text>
        </ThemedPressable>
      </View>
    </View>
  );
}

function getCombinations(setSize: number): number | undefined {
  const table: Record<number, number> = { 8: 28, 10: 210, 12: 924 };
  return table[setSize];
}
