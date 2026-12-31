import { useTranslation } from '@/lib/i18n';
import React, { useMemo } from 'react';
import { Modal, View, Text, Pressable } from 'react-native';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react-native';
import { computePercentiles } from '@/lib/analyticsCompute';
import { useTheme } from '@/lib/theme';
import { useIsDark } from '@/lib/useIsDark';
import { getHeatmapColor } from './heatmapCell';
import type { FrequencyData, NumberDetail, TrendDirection } from '../types';

interface NumberDetailPopupProps {
  number: number | null;
  frequencyData: FrequencyData;
  numberDetail: NumberDetail | null;
  onClose: () => void;
}

function formatDate(isoDate: string): string {
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  const d = new Date(isoDate);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

interface AppearanceRow {
  drawNumber: number;
  dateFormatted: string;
}

export function NumberDetailPopup({
  number,
  frequencyData,
  numberDetail,
  onClose,
}: NumberDetailPopupProps) {
  const { colors } = useTheme();
  const isDark = useIsDark();
  const { t } = useTranslation();
  const visible = number !== null;

  const { frequency, appearances, trend, ballColors } = useMemo(() => {
    if (number === null) {
      return {
        frequency: 0,
        appearances: [] as AppearanceRow[],
        trend: 'flat' as TrendDirection,
        ballColors: { bg: colors.primary, text: colors.primaryText },
      };
    }

    const freq = numberDetail?.frequency ?? frequencyData.frequencies[number] ?? 0;
    const percentiles = computePercentiles(frequencyData.frequencies);
    const percentile = percentiles.get(number) ?? 0;
    const heatColors = getHeatmapColor(percentile, freq, isDark);

    const last10: AppearanceRow[] = (numberDetail?.lastAppearances ?? []).map((item) => ({
      drawNumber: item.drawNumber,
      dateFormatted: formatDate(item.date),
    }));

    return {
      frequency: freq,
      appearances: last10,
      trend: numberDetail?.trend ?? ('flat' as TrendDirection),
      ballColors: heatColors,
    };
  }, [number, frequencyData, numberDetail, isDark, colors.primary, colors.primaryText]);

  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus;
  const trendColor =
    trend === 'up' ? colors.success : trend === 'down' ? colors.danger : colors.textMuted;
  const trendLabel =
    trend === 'up'
      ? t('analytics.trendingUp')
      : trend === 'down'
        ? t('analytics.trendingDown')
        : t('analytics.steady');

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={{
          flex: 1,
          backgroundColor: colors.overlay,
          alignItems: 'center',
          justifyContent: 'center',
        }}
        onPress={onClose}
        accessibilityLabel={t('analytics.closeDetail')}
        accessibilityRole="button"
      >
        <Pressable
          accessible={false} // inner sheet: taps must not reach the backdrop
          style={{
            backgroundColor: colors.surface,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 22,
            width: 300,
            maxHeight: '80%',
          }}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={{ alignItems: 'center', marginBottom: 16 }}>
            <View
              testID="number-detail-ball"
              style={{
                width: 54,
                height: 54,
                borderRadius: 27,
                backgroundColor: ballColors.bg,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  color: ballColors.text,
                  fontVariant: ['tabular-nums'],
                  fontWeight: '600',
                  fontSize: 22,
                }}
              >
                {number}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 }}>
              <TrendIcon size={15} color={trendColor} />
              <Text style={{ color: trendColor, fontSize: 12.5, fontWeight: '500' }}>
                {trendLabel}
              </Text>
            </View>
          </View>

          <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '600', marginBottom: 8 }}>
            {t('analytics.last10')}
          </Text>

          {appearances.length === 0 ? (
            <Text style={{ color: colors.textMuted, fontSize: 13, marginBottom: 12 }}>
              {t('analytics.noAppearances')}
            </Text>
          ) : (
            <View style={{ marginBottom: 12, gap: 4 }}>
              {appearances.map((item) => (
                <View
                  key={item.drawNumber}
                  style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 }}
                >
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: 13,
                      fontVariant: ['tabular-nums'],
                      fontWeight: '500',
                    }}
                  >
                    {t('common.drawNumber', { number: item.drawNumber })}
                  </Text>
                  <Text
                    style={{
                      color: colors.textSecondary,
                      fontSize: 13,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {item.dateFormatted}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12 }}>
            <Text
              style={{
                color: colors.textSecondary,
                fontSize: 12.5,
                textAlign: 'center',
                fontVariant: ['tabular-nums'],
              }}
            >
              {t('analytics.appearedTotal', { count: frequency })}
            </Text>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
