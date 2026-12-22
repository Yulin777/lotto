import { useTranslation } from '@/lib/i18n';
import React from 'react';
import { View, Text } from 'react-native';
import { WidgetHeader } from './cardInfoButton';
import type { DrawResult } from '@/lib/types';
import { useTheme } from '@/lib/theme';

interface CommonPairsWidgetProps {
  draws: DrawResult[];
}

interface PairEntry {
  a: number;
  b: number;
  count: number;
}

function computeTopPairs(draws: DrawResult[], topN: number = 4): PairEntry[] {
  const pairMap = new Map<string, { a: number; b: number; count: number }>();

  for (const draw of draws) {
    const nums = draw.numbers;
    for (let i = 0; i < nums.length; i++) {
      for (let j = i + 1; j < nums.length; j++) {
        const a = Math.min(nums[i], nums[j]);
        const b = Math.max(nums[i], nums[j]);
        const key = `${a}-${b}`;
        const existing = pairMap.get(key);
        if (existing) {
          existing.count++;
        } else {
          pairMap.set(key, { a, b, count: 1 });
        }
      }
    }
  }

  return [...pairMap.values()]
    .sort((x, y) => y.count - x.count)
    .slice(0, topN);
}

function PairBadge({ pair }: { pair: PairEntry }) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.border,
        paddingVertical: 12,
        paddingHorizontal: 14,
      }}
    >
      <View style={{ flexDirection: 'row', direction: 'ltr', width: 58 }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1,
          }}
        >
          <Text
            style={{
              color: colors.primaryText,
              fontSize: 13,
              fontWeight: '600',
              fontVariant: ['tabular-nums'],
            }}
          >
            {String(pair.a).padStart(2, '0')}
          </Text>
        </View>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
            marginLeft: -10,
            borderWidth: 2.5,
            borderColor: colors.surface,
          }}
        >
          <Text
            style={{
              color: '#FFFFFF',
              fontSize: 13,
              fontWeight: '600',
              fontVariant: ['tabular-nums'],
            }}
          >
            {String(pair.b).padStart(2, '0')}
          </Text>
        </View>
      </View>

      <View style={{ marginLeft: 10 }}>
        <Text
          style={{
            fontSize: 17,
            fontWeight: '600',
            fontVariant: ['tabular-nums'],
            color: colors.text,
          }}
        >
          {pair.count}x
        </Text>
        <Text style={{ fontSize: 11, color: colors.textMuted }}>{t('analytics.together')}</Text>
      </View>
    </View>
  );
}

export const CommonPairsWidget = React.memo(function CommonPairsWidget({ draws }: CommonPairsWidgetProps) {
  const { t } = useTranslation();
  if (draws.length === 0) return null;

  const pairs = computeTopPairs(draws, 4);
  if (pairs.length === 0) return null;

  return (
    <View>
      <WidgetHeader
        title={t('analytics.commonPairs')}
        description={t('analytics.commonPairsDesc')}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {pairs.map((pair) => (
          <View key={`${pair.a}-${pair.b}`} style={{ flex: 1, minWidth: '44%' }}>
            <PairBadge pair={pair} />
          </View>
        ))}
      </View>
    </View>
  );
});
