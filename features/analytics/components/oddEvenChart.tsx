import React from 'react';
import { View, Text } from 'react-native';
import { useIsDark } from '@/lib/useIsDark';
import Svg, { Circle } from 'react-native-svg';
import { WidgetHeader } from './cardInfoButton';
import { C } from '@/constants/Colors';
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
  const isDark = useIsDark();
  if (draws.length === 0) return null;

  const { oddPct } = computeOddEvenRatio(draws);
  const SIZE = 110;
  const STROKE = 12;
  const RADIUS = (SIZE - STROKE) / 2;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
  const oddArc = (oddPct / 100) * CIRCUMFERENCE;
  const CENTER = SIZE / 2;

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
          backgroundColor: isDark ? C.surfaceDark : C.surface,
          borderRadius: 12,
          padding: 16,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: isDark ? 0 : 0.05,
          shadowRadius: 4,
          elevation: isDark ? 0 : 1,
        }}
      >
        <View style={{ width: SIZE, height: SIZE, position: 'relative' }}>
          <Svg width={SIZE} height={SIZE}>
            {/* Blue background ring (even) */}
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              stroke={C.even}
              strokeWidth={STROKE}
              fill="none"
            />
            {/* Red foreground arc (odd) */}
            <Circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              stroke={C.primary}
              strokeWidth={STROKE}
              fill="none"
              strokeDasharray={`${oddArc} ${CIRCUMFERENCE - oddArc}`}
              strokeDashoffset={CIRCUMFERENCE * 0.25}
              strokeLinecap="round"
            />
          </Svg>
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
            <Text style={{ fontSize: 20, fontWeight: '700', color: isDark ? '#F0F0F5' : C.text }}>
              {oddPct}%
            </Text>
          </View>
        </View>

        {/* Legend */}
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.primary }} />
            <Text style={{ fontSize: 11, color: C.primary, fontWeight: '500' }}>Odd</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.even }} />
            <Text style={{ fontSize: 11, color: C.even, fontWeight: '500' }}>Even</Text>
          </View>
        </View>
      </View>
    </View>
  );
});
