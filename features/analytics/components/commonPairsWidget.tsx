import React from 'react';
import { View, Text } from 'react-native';
import { C } from '@/constants/Colors';
import { useIsDark } from '@/lib/useIsDark';
import { WidgetHeader } from './cardInfoButton';
import type { DrawResult } from '@/lib/types';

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

function PairBadge({ pair, isDark }: { pair: PairEntry; isDark: boolean }) {
  const cardBg = isDark ? C.surfaceDark : C.surface;
  const borderColor = isDark ? C.surfaceDark : C.surface;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: cardBg,
        borderRadius: 12,
        paddingVertical: 12,
        paddingHorizontal: 14,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: isDark ? 0 : 0.05,
        shadowRadius: 3,
        elevation: isDark ? 0 : 1,
      }}
    >
      {/* Overlapping circles — red + blue with card-colored border gap */}
      <View style={{ flexDirection: 'row', width: 62 }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: C.primary,
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1,
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
            {String(pair.a).padStart(2, '0')}
          </Text>
        </View>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: C.even,
            alignItems: 'center',
            justifyContent: 'center',
            marginLeft: -12,
            borderWidth: 3,
            borderColor,
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
            {String(pair.b).padStart(2, '0')}
          </Text>
        </View>
      </View>

      {/* Frequency */}
      <View style={{ marginLeft: 10 }}>
        <Text style={{ fontSize: 18, fontWeight: '700', color: isDark ? '#F0F0F5' : C.text }}>
          {pair.count}x
        </Text>
        <Text style={{ fontSize: 10, color: C.textMuted }}>Freq</Text>
      </View>
    </View>
  );
}

export const CommonPairsWidget = React.memo(function CommonPairsWidget({ draws }: CommonPairsWidgetProps) {
  const isDark = useIsDark();

  if (draws.length === 0) return null;

  const pairs = computeTopPairs(draws, 4);
  if (pairs.length === 0) return null;

  return (
    <View>
      <WidgetHeader
        title="Common Pairs"
        description="The most frequently co-occurring number pairs across all draws. Use these to spot numbers that tend to appear together."
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {pairs.map((pair) => (
          <View key={`${pair.a}-${pair.b}`} style={{ flex: 1, minWidth: '40%' }}>
            <PairBadge pair={pair} isDark={isDark} />
          </View>
        ))}
      </View>
    </View>
  );
});
