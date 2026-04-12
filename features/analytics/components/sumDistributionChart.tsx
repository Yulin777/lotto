import React from 'react';
import { View, Text } from 'react-native';
import { useIsDark } from '@/lib/useIsDark';
import { WidgetHeader } from './cardInfoButton';
import { C } from '@/constants/Colors';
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

const BUCKET_DEFS = [
  { label: 'Low', min: 21, max: 99, isGolden: false },
  { label: 'Avg', min: 100, max: 130, isGolden: true },
  { label: 'High', min: 131, max: 300, isGolden: false },
];

const MAX_BAR_HEIGHT = 80;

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
  const isDark = useIsDark();
  if (draws.length === 0) return null;

  const buckets = computeBuckets(draws);
  const maxCount = Math.max(...buckets.map((b) => b.count), 1);

  return (
    <View style={{ flex: 1 }}>
      <WidgetHeader
        title="Sum Dist."
        titleSize={13}
        description="The sum of all 6 numbers in each draw, grouped into Low (21-99), Average (100-130), and High (131+). Most winning draws fall in the Average range."
      />
      <View
        style={{
          flex: 1,
          backgroundColor: isDark ? C.surfaceDark : C.surface,
          borderRadius: 12,
          padding: 16,
          alignItems: 'center',
          justifyContent: 'flex-end',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: isDark ? 0 : 0.05,
          shadowRadius: 4,
          elevation: isDark ? 0 : 1,
        }}
      >

      {/* Bars */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: MAX_BAR_HEIGHT, gap: 6, width: '100%' }}>
        {buckets.map((bucket) => {
          const barHeight = bucket.count > 0
            ? Math.max((bucket.count / maxCount) * MAX_BAR_HEIGHT, 6)
            : 0;
          return (
            <View key={bucket.label} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
              <View
                style={{
                  width: '70%',
                  height: barHeight,
                  backgroundColor: bucket.isGolden ? C.primary : C.primaryLight,
                  borderRadius: 3,
                }}
              />
            </View>
          );
        })}
      </View>

      {/* Labels */}
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, width: '100%' }}>
        {buckets.map((bucket) => (
          <View key={bucket.label} style={{ flex: 1, alignItems: 'center' }}>
            <Text
              style={{
                fontSize: 11,
                color: bucket.isGolden ? C.primary : C.textMuted,
                fontWeight: bucket.isGolden ? '600' : '400',
              }}
            >
              {bucket.label}
            </Text>
          </View>
        ))}
      </View>
      </View>
    </View>
  );
});
