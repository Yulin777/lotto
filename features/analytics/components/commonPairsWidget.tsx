import React from 'react';
import { View, Text } from 'react-native';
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

const PAIR_COLORS = ['#DC2626', '#EF4444', '#F87171', '#FCA5A5'];

function PairBadge({ pair, color, index }: { pair: PairEntry; color: string; index: number }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'white',
        borderRadius: 10,
        paddingVertical: 10,
        paddingHorizontal: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
        elevation: 1,
      }}
    >
      {/* Overlapping circles */}
      <View style={{ flexDirection: 'row', width: 52 }}>
        <View
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: color,
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1,
          }}
        >
          <Text style={{ color: 'white', fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
            {String(pair.a).padStart(2, '0')}
          </Text>
        </View>
        <View
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: color,
            alignItems: 'center',
            justifyContent: 'center',
            marginLeft: -12,
            borderWidth: 2,
            borderColor: 'white',
          }}
        >
          <Text style={{ color: 'white', fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
            {String(pair.b).padStart(2, '0')}
          </Text>
        </View>
      </View>

      {/* Frequency */}
      <View style={{ marginLeft: 8 }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: '#1A1A2E' }}>
          {pair.count}x
        </Text>
        <Text style={{ fontSize: 10, color: '#9CA3AF' }}>Freq</Text>
      </View>
    </View>
  );
}

export const CommonPairsWidget = React.memo(function CommonPairsWidget({ draws }: CommonPairsWidgetProps) {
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
        {pairs.map((pair, i) => (
          <View key={`${pair.a}-${pair.b}`} style={{ flex: 1, minWidth: '40%' }}>
            <PairBadge pair={pair} color={PAIR_COLORS[i] ?? '#FCA5A5'} index={i} />
          </View>
        ))}
      </View>
    </View>
  );
});
