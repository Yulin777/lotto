import { useTranslation } from '@/lib/i18n';
import React from 'react';
import { View, Text } from 'react-native';
import { useIsDark } from '@/lib/useIsDark';
import { darkColors, lightColors } from '@/lib/theme';

interface HeatmapCellProps {
  number: number;
  frequency: number;
  percentile: number; // 0-1, based on rank among all 37 numbers
  totalDraws: number;
  /**
   * Set when a pressable wrapper already exposes this number's name (#92). Two nodes with
   * one name make a screen reader announce the grid twice, and make the label ambiguous
   * to tests, so the wrapper owns the name and the cell stays out of the a11y tree.
   */
  labelledByParent?: boolean;
}

export function getHeatmapColor(
  percentile: number,
  frequency: number,
  isDark: boolean,
): { bg: string; text: string } {
  // Colours come from the theme tokens, so there is one palette (#104).
  const colors = isDark ? darkColors : lightColors;
  if (frequency === 0) return { bg: isDark ? '#374151' : '#E5E7EB', text: colors.textMuted };
  if (percentile >= 0.8) return { bg: colors.heatHot, text: '#FFFFFF' };
  if (percentile >= 0.6) return { bg: '#F87171', text: '#FFFFFF' };
  if (percentile >= 0.4) return { bg: '#FCA5A5', text: '#7F1D1D' };
  if (percentile >= 0.2) return { bg: '#BFDBFE', text: '#1E3A5F' };
  return { bg: colors.heatCold, text: '#1E3A5F' };
}

function getSize(percentile: number): number {
  // Larger circles for more extreme frequencies
  if (percentile >= 0.8) return 38;
  if (percentile >= 0.6) return 36;
  if (percentile >= 0.4) return 34;
  if (percentile >= 0.2) return 36;
  return 38;
}

export const HeatmapCell = React.memo(function HeatmapCell({
  number,
  frequency,
  percentile,
  labelledByParent = false,
}: HeatmapCellProps) {
  const isDark = useIsDark();
  const { t } = useTranslation();
  const { bg, text } = getHeatmapColor(percentile, frequency, isDark);
  const size = frequency === 0 ? 32 : getSize(percentile);

  return (
    <View
      accessible={!labelledByParent}
      accessibilityLabel={
        labelledByParent ? undefined : t('analytics.heatmapCellA11y', { number, count: frequency })
      }
      style={{
        width: 40,
        height: 40,
        maxWidth: '100%',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          style={{
            color: text,
            fontVariant: ['tabular-nums'],
            fontWeight: '700',
            fontSize: size > 38 ? 15 : 13,
          }}
        >
          {number}
        </Text>
      </View>
    </View>
  );
});
