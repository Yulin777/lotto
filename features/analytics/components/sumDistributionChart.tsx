import { useTranslation, type TranslationKey } from '@/lib/i18n';
import React from 'react';
import { View, Text } from 'react-native';
import { WidgetHeader } from './cardInfoButton';
import type { DrawResult } from '@/lib/types';
import { useTheme } from '@/lib/theme';

interface SumDistributionChartProps {
  draws: DrawResult[];
}

interface Bucket {
  labelKey: TranslationKey;
  min: number;
  max: number;
  count: number;
  isGolden: boolean;
}

const BUCKET_DEFS = [
  { labelKey: 'analytics.sumLow', min: 21, max: 99, isGolden: false },
  { labelKey: 'analytics.sumAvg', min: 100, max: 130, isGolden: true },
  { labelKey: 'analytics.sumHigh', min: 131, max: 300, isGolden: false },
] as const;

const MAX_BAR_HEIGHT = 80;

function computeBuckets(draws: DrawResult[]): Bucket[] {
  const buckets: Bucket[] = BUCKET_DEFS.map((def): Bucket => ({ ...def, count: 0 }));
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
  const { colors } = useTheme();
  const { t } = useTranslation();
  if (draws.length === 0) return null;

  const buckets = computeBuckets(draws);
  const maxCount = Math.max(...buckets.map((b) => b.count), 1);

  return (
    <View style={{ flex: 1 }}>
      <WidgetHeader
        title={t('analytics.sumDist')}
        titleSize={13.5}
        description={t('analytics.sumDistDesc')}
      />
      <View
        style={{
          flex: 1,
          backgroundColor: colors.surface,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: colors.border,
          padding: 16,
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: MAX_BAR_HEIGHT, gap: 8, width: '100%' }}>
          {buckets.map((bucket) => {
            const barHeight =
              bucket.count > 0
                ? Math.max((bucket.count / maxCount) * MAX_BAR_HEIGHT, 6)
                : 0;
            return (
              <View key={bucket.labelKey} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
                <View
                  style={{
                    width: '68%',
                    height: barHeight,
                    backgroundColor: bucket.isGolden ? colors.primary : colors.border,
                    borderRadius: 4,
                  }}
                />
              </View>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, width: '100%' }}>
          {buckets.map((bucket) => (
            <View key={bucket.labelKey} style={{ flex: 1, alignItems: 'center' }}>
              <Text
                style={{
                  fontSize: 11.5,
                  color: bucket.isGolden ? colors.text : colors.textMuted,
                  fontWeight: bucket.isGolden ? '600' : '400',
                }}
              >
                {t(bucket.labelKey)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
});
