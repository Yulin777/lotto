import { useTranslation, type TranslationKey } from '@/lib/i18n';
import React from 'react';
import { View, Text } from 'react-native';
import { WidgetHeader } from './cardInfoButton';
import { computeSumDistribution } from '@/lib/analyticsCompute';
import type { DrawResult } from '@/lib/types';
import type { SumBucketKey, SumDistributionBucket } from '../types';
import { useTheme } from '@/lib/theme';

interface SumDistributionChartProps {
  buckets?: SumDistributionBucket[];
  draws?: DrawResult[];
}

const BUCKET_META: Record<SumBucketKey, { labelKey: TranslationKey; isGolden: boolean }> = {
  low: { labelKey: 'analytics.sumLow', isGolden: false },
  avg: { labelKey: 'analytics.sumAvg', isGolden: true },
  high: { labelKey: 'analytics.sumHigh', isGolden: false },
};

const MAX_BAR_HEIGHT = 80;

export const SumDistributionChart = React.memo(function SumDistributionChart({
  buckets: propBuckets,
  draws,
}: SumDistributionChartProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  const resolved = propBuckets ?? (draws ? computeSumDistribution(draws) : []);
  const totalCount = resolved.reduce((acc, b) => acc + b.count, 0);
  if (totalCount === 0) return null;

  const maxCount = Math.max(...resolved.map((b) => b.count), 1);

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
          {resolved.map((bucket) => {
            const meta = BUCKET_META[bucket.key];
            const barHeight =
              bucket.count > 0
                ? Math.max((bucket.count / maxCount) * MAX_BAR_HEIGHT, 6)
                : 0;
            return (
              <View key={bucket.key} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
                <View
                  style={{
                    width: '68%',
                    height: barHeight,
                    backgroundColor: meta.isGolden ? colors.primary : colors.border,
                    borderRadius: 4,
                  }}
                />
              </View>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, width: '100%' }}>
          {resolved.map((bucket) => {
            const meta = BUCKET_META[bucket.key];
            return (
              <View key={bucket.key} style={{ flex: 1, alignItems: 'center' }}>
                <Text
                  style={{
                    fontSize: 11.5,
                    color: meta.isGolden ? colors.text : colors.textMuted,
                    fontWeight: meta.isGolden ? '600' : '400',
                  }}
                >
                  {t(meta.labelKey)}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
});
