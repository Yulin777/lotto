import { useTranslation, type TranslationKey } from '@/lib/i18n';
import React from 'react';
import { View, Text } from 'react-native';
import { WidgetHeader } from './cardInfoButton';
import {
  computeSumDistribution,
  sumDistributionShares,
} from '@/lib/analyticsCompute';
import type { DrawResult } from '@/lib/types';
import type { SumBucketKey, SumDistributionBucket } from '../types';
import { useTheme } from '@/lib/theme';

interface SumDistributionChartProps {
  buckets?: SumDistributionBucket[];
  draws?: DrawResult[];
}

export const SUM_BUCKET_LABEL_KEYS: Record<SumBucketKey, TranslationKey> = {
  under_80: 'analytics.sumUnder80',
  '80_99': 'analytics.sum80to99',
  '100_119': 'analytics.sum100to119',
  '120_139': 'analytics.sum120to139',
  '140_159': 'analytics.sum140to159',
  '160_plus': 'analytics.sum160plus',
};

/**
 * Muted warm ramp tied to each bucket (low sums cool/neutral, mid sums the
 * brand red, high sums warm brown), readable on light and dark surfaces.
 */
export const SUM_BUCKET_COLORS: Record<SumBucketKey, { light: string; dark: string }> = {
  under_80: { light: '#8FA3B8', dark: '#7F93A8' },
  '80_99': { light: '#C9A27E', dark: '#B8926E' },
  '100_119': { light: '#C83232', dark: '#D9564F' },
  '120_139': { light: '#A8503F', dark: '#C0685A' },
  '140_159': { light: '#8C6A4F', dark: '#A68468' },
  '160_plus': { light: '#6E625C', dark: '#8A7D75' },
};

export const SumDistributionChart = React.memo(function SumDistributionChart({
  buckets: propBuckets,
  draws,
}: SumDistributionChartProps) {
  const { colors, isDark } = useTheme();
  const { t, isRTL } = useTranslation();

  const resolved = propBuckets ?? (draws ? computeSumDistribution(draws) : []);
  const totalCount = resolved.reduce((acc, b) => acc + b.count, 0);
  if (totalCount === 0) return null;

  const rows = sumDistributionShares(resolved);
  const topKey = rows[0]?.key;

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
          paddingVertical: 12,
          paddingHorizontal: 12,
          justifyContent: 'center',
          gap: 7,
        }}
      >
        {rows.map((bucket) => {
          const swatch = SUM_BUCKET_COLORS[bucket.key];
          const isTop = bucket.key === topKey;
          return (
            <View
              key={bucket.key}
              testID={`sum-bucket-${bucket.key}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
            >
              <View
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 3,
                  backgroundColor: isDark ? swatch.dark : swatch.light,
                }}
              />
              <Text
                numberOfLines={1}
                style={{
                  flex: 1,
                  fontSize: 11.5,
                  // Same alignment for Hebrew labels and numeric ranges: next to the swatch.
                  textAlign: isRTL ? 'right' : 'left',
                  color: isTop ? colors.text : colors.textSecondary,
                  fontWeight: isTop ? '600' : '400',
                }}
              >
                {t(SUM_BUCKET_LABEL_KEYS[bucket.key])}
              </Text>
              <Text
                style={{
                  fontSize: 11.5,
                  fontVariant: ['tabular-nums'],
                  color: isTop ? colors.text : colors.textSecondary,
                  fontWeight: isTop ? '600' : '500',
                }}
              >
                {`${bucket.percent.toFixed(1)}%`}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
});
