import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { useDraws } from '@/features/results/useDraws';
import { useRangeAnalytics } from '@/features/analytics/useAnalytics';
import { SUM_BUCKET_LABEL_KEYS } from '@/features/analytics/components/sumDistributionChart';
import { computeSumRangeHint } from '../sumRangeHint';

interface SumRangeHintProps {
  selectedNumbers: number[];
  setSize: number;
}

const LINE_HEIGHT = 18;

/**
 * Subtle line under the number grid: "Sum 112 · in the 100–119 range, like 29% of past draws".
 * Uses the all-time sum distribution from the shared analytics cache/compute.
 * The slot always keeps its height so showing or hiding the line never shifts the layout.
 */
export function SumRangeHint({ selectedNumbers, setSize }: SumRangeHintProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { latestDraw, pastDraws } = useDraws();
  const draws = useMemo(
    () => (latestDraw ? [latestDraw, ...pastDraws] : []),
    [latestDraw, pastDraws],
  );
  const { data } = useRangeAnalytics(draws, 'all_time');

  const hint =
    setSize === 6 && selectedNumbers.length === 6
      ? computeSumRangeHint(selectedNumbers, setSize, data.sumDistribution)
      : null;

  return (
    <View
      testID="sum-range-hint-slot"
      style={{ height: LINE_HEIGHT, marginTop: 10, paddingHorizontal: 16, justifyContent: 'center' }}
    >
      {hint && (
        <Text
          testID="sum-range-hint"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ fontSize: 12.5, lineHeight: LINE_HEIGHT, color: colors.textMuted, textAlign: 'center' }}
        >
          {t('build.sumHint', {
            sum: hint.sum,
            range: t(SUM_BUCKET_LABEL_KEYS[hint.bucketKey]),
            percent: hint.percent,
          })}
        </Text>
      )}
    </View>
  );
}
