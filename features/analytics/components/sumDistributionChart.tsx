import React from 'react';
import { View, Text } from 'react-native';
import type { DrawResult } from '@/lib/types';

interface SumDistributionChartProps {
  draws: DrawResult[];
}

interface Bucket {
  label: string;
  min: number;
  max: number;
  count: number;
  isGolden: boolean;
}

const BUCKET_DEFS: { label: string; min: number; max: number; isGolden: boolean }[] = [
  { label: '21-60', min: 21, max: 60, isGolden: false },
  { label: '61-80', min: 61, max: 80, isGolden: false },
  { label: '81-100', min: 81, max: 100, isGolden: false },
  { label: '100-115', min: 100, max: 115, isGolden: true },
  { label: '116-130', min: 116, max: 130, isGolden: true },
  { label: '131-160', min: 131, max: 160, isGolden: false },
  { label: '161-180', min: 161, max: 180, isGolden: false },
  { label: '181+', min: 181, max: Infinity, isGolden: false },
];

const MAX_BAR_HEIGHT = 120;
const GOLD_COLOR = '#F59E0B';
const INDIGO_COLOR = '#6366F1';

function computeBuckets(draws: DrawResult[]): Bucket[] {
  const buckets: Bucket[] = BUCKET_DEFS.map((def) => ({ ...def, count: 0 }));

  for (const draw of draws) {
    const sum = draw.numbers.reduce((a, b) => a + b, 0);
    for (const bucket of buckets) {
      if (sum >= bucket.min && sum <= bucket.max) {
        bucket.count++;
        break;
      }
    }
  }

  return buckets;
}

export const SumDistributionChart = React.memo(function SumDistributionChart({
  draws,
}: SumDistributionChartProps) {
  if (draws.length === 0) {
    return (
      <View className="mt-4">
        <Text className="text-base font-semibold text-zinc-800 dark:text-zinc-200 mb-3">
          Sum Distribution
        </Text>
        <Text className="text-sm text-zinc-500 dark:text-zinc-400">No data</Text>
      </View>
    );
  }

  const buckets = computeBuckets(draws);
  const maxCount = Math.max(...buckets.map((b) => b.count), 1);

  // Find indices of golden zone columns for background band
  const goldenStartIdx = buckets.findIndex((b) => b.isGolden);
  const goldenEndIdx = buckets.length - 1 - [...buckets].reverse().findIndex((b) => b.isGolden);

  return (
    <View className="mt-4">
      <Text className="text-base font-semibold text-zinc-800 dark:text-zinc-200 mb-3">
        Sum Distribution
      </Text>

      {/* Chart container */}
      <View style={{ height: MAX_BAR_HEIGHT + 30, position: 'relative' }}>
        {/* Golden zone background band */}
        {goldenStartIdx >= 0 && (
          <View
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${(goldenStartIdx / buckets.length) * 100}%`,
              width: `${((goldenEndIdx - goldenStartIdx + 1) / buckets.length) * 100}%`,
              backgroundColor: 'rgba(245, 158, 11, 0.08)',
              borderRadius: 4,
            }}
          />
        )}

        {/* Bars row */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            height: MAX_BAR_HEIGHT,
            gap: 4,
          }}
        >
          {buckets.map((bucket) => {
            const barHeight = bucket.count > 0
              ? Math.max((bucket.count / maxCount) * MAX_BAR_HEIGHT, 4)
              : 0;

            return (
              <View
                key={bucket.label}
                style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}
              >
                {bucket.count > 0 && (
                  <Text
                    style={{
                      fontSize: 9,
                      color: '#71717A',
                      fontFamily: 'Courier',
                      fontWeight: '600',
                      marginBottom: 2,
                    }}
                  >
                    {bucket.count}
                  </Text>
                )}
                <View
                  style={{
                    width: '80%',
                    height: barHeight,
                    backgroundColor: bucket.isGolden ? GOLD_COLOR : INDIGO_COLOR,
                    borderRadius: 3,
                  }}
                />
              </View>
            );
          })}
        </View>

        {/* X-axis labels */}
        <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
          {buckets.map((bucket) => (
            <View key={bucket.label} style={{ flex: 1, alignItems: 'center' }}>
              <Text
                style={{
                  fontSize: 8,
                  color: '#A1A1AA',
                  textAlign: 'center',
                }}
                numberOfLines={1}
              >
                {bucket.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Sweet spot label */}
      <Text
        style={{
          color: GOLD_COLOR,
          fontSize: 11,
          marginTop: 4,
          textAlign: 'center',
        }}
      >
        Sweet spot: 100-130
      </Text>
    </View>
  );
});
