import React from 'react';
import { View, Text } from 'react-native';
import { WidgetHeader } from './cardInfoButton';
import type { DrawResult } from '@/lib/types';

interface OddEvenChartProps {
  draws: DrawResult[];
}

function computeOddEvenRatio(draws: DrawResult[]): { oddPct: number; evenPct: number } {
  if (draws.length === 0) return { oddPct: 0, evenPct: 0 };
  let totalOdd = 0;
  let totalNumbers = 0;
  for (const draw of draws) {
    for (const n of draw.numbers) {
      if (n % 2 === 1) totalOdd++;
      totalNumbers++;
    }
  }
  if (totalNumbers === 0) return { oddPct: 0, evenPct: 0 };
  const oddPct = Math.round((totalOdd / totalNumbers) * 100);
  return { oddPct, evenPct: 100 - oddPct };
}

export const OddEvenChart = React.memo(function OddEvenChart({ draws }: OddEvenChartProps) {
  if (draws.length === 0) return null;

  const { oddPct, evenPct } = computeOddEvenRatio(draws);
  const RING_SIZE = 110;
  const STROKE = 12;

  // SVG-free donut: two overlapping half-circles via border
  // We'll use a simpler approach: show percentage in center with colored arc indicators
  return (
    <View style={{ flex: 1 }}>
      <WidgetHeader
        title="Odd vs Even"
        titleSize={13}
        description="The ratio of odd to even numbers across all draws. A balanced mix (close to 50/50) is most common in winning combinations."
      />
      <View
        style={{
          flex: 1,
          backgroundColor: 'white',
          borderRadius: 12,
          padding: 16,
          alignItems: 'center',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.05,
          shadowRadius: 4,
          elevation: 1,
        }}
      >
      {/* Donut ring — two-semicircle technique for accurate percentage */}
      <View style={{ width: RING_SIZE, height: RING_SIZE, position: 'relative' }}>
        {/* Base ring (even = blue) */}
        <View
          style={{
            width: RING_SIZE,
            height: RING_SIZE,
            borderRadius: RING_SIZE / 2,
            borderWidth: STROKE,
            borderColor: '#3B82F6',
          }}
        />

        {/* Right half mask — always shows red for first 50% */}
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: RING_SIZE,
            height: RING_SIZE,
            overflow: 'hidden',
          }}
        >
          {/* Clip to right half */}
          <View style={{ position: 'absolute', top: 0, left: RING_SIZE / 2, width: RING_SIZE / 2, height: RING_SIZE, overflow: 'hidden' }}>
            <View
              style={{
                width: RING_SIZE,
                height: RING_SIZE,
                marginLeft: -(RING_SIZE / 2),
                borderRadius: RING_SIZE / 2,
                borderWidth: STROKE,
                borderColor: 'transparent',
                borderTopColor: '#DC2626',
                borderRightColor: '#DC2626',
                transform: [{ rotate: `${Math.min(oddPct, 50) * 3.6 - 90}deg` }],
              }}
            />
          </View>

          {/* Left half — only shows if > 50% */}
          {oddPct > 50 && (
            <View style={{ position: 'absolute', top: 0, left: 0, width: RING_SIZE / 2, height: RING_SIZE, overflow: 'hidden' }}>
              <View
                style={{
                  width: RING_SIZE,
                  height: RING_SIZE,
                  borderRadius: RING_SIZE / 2,
                  borderWidth: STROKE,
                  borderColor: 'transparent',
                  borderTopColor: '#DC2626',
                  borderLeftColor: '#DC2626',
                  transform: [{ rotate: `${(oddPct - 50) * 3.6 + 90}deg` }],
                }}
              />
            </View>
          )}
        </View>

        {/* Center label */}
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontSize: 20, fontWeight: '700', color: '#1A1A2E' }}>
            {oddPct}%
          </Text>
        </View>
      </View>

      {/* Legend */}
      <View style={{ flexDirection: 'row', gap: 16, marginTop: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#DC2626' }} />
          <Text style={{ fontSize: 11, color: '#DC2626', fontWeight: '500' }}>Odd</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#3B82F6' }} />
          <Text style={{ fontSize: 11, color: '#3B82F6', fontWeight: '500' }}>Even</Text>
        </View>
      </View>
      </View>
    </View>
  );
});
