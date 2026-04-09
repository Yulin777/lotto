import React from 'react';
import { View, Text } from 'react-native';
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
  const evenPct = 100 - oddPct;
  return { oddPct, evenPct };
}

export const OddEvenChart = React.memo(function OddEvenChart({ draws }: OddEvenChartProps) {
  if (draws.length === 0) {
    return (
      <View className="mt-4">
        <Text className="text-base font-semibold text-zinc-800 dark:text-zinc-200 mb-3">
          Odd / Even Distribution
        </Text>
        <Text className="text-sm text-zinc-500 dark:text-zinc-400">No data</Text>
      </View>
    );
  }

  const { oddPct, evenPct } = computeOddEvenRatio(draws);

  return (
    <View className="mt-4">
      <Text className="text-base font-semibold text-zinc-800 dark:text-zinc-200 mb-3">
        Odd / Even Distribution
      </Text>

      {/* Stacked horizontal bar */}
      <View
        style={{
          flexDirection: 'row',
          height: 32,
          borderRadius: 8,
          overflow: 'hidden',
        }}
      >
        {/* Odd portion */}
        <View
          style={{
            flex: oddPct,
            backgroundColor: '#DC2626',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {oddPct > 10 && (
            <Text
              style={{
                color: 'white',
                fontFamily: 'Courier',
                fontWeight: '600',
                fontSize: 12,
              }}
            >
              {oddPct}%
            </Text>
          )}
        </View>

        {/* Even portion */}
        <View
          style={{
            flex: evenPct,
            backgroundColor: '#6366F1',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {evenPct > 10 && (
            <Text
              style={{
                color: 'white',
                fontFamily: 'Courier',
                fontWeight: '600',
                fontSize: 12,
              }}
            >
              {evenPct}%
            </Text>
          )}
        </View>
      </View>

      {/* Caption */}
      <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 text-center">
        Odd: {oddPct}% | Even: {evenPct}%
      </Text>
    </View>
  );
});
