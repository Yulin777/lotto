import { useTranslation } from '@/lib/i18n';
import React, { useMemo } from 'react';
import { Modal, View, Text, Pressable } from 'react-native';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react-native';
import type { DrawResult } from '@/lib/types';
import { useTheme } from '@/lib/theme';

interface NumberDetailPopupProps {
  number: number | null;
  draws: DrawResult[];
  onClose: () => void;
}

const NUMBERS = Array.from({ length: 37 }, (_, i) => i + 1);

function computePercentile(
  targetNumber: number,
  draws: DrawResult[],
): { frequency: number; percentile: number } {
  const frequencies: Record<number, number> = {};
  for (const n of NUMBERS) frequencies[n] = 0;
  for (const draw of draws) {
    for (const n of draw.numbers) {
      frequencies[n] = (frequencies[n] ?? 0) + 1;
    }
  }

  const frequency = frequencies[targetNumber] ?? 0;
  const sorted = [...NUMBERS].sort((a, b) => (frequencies[a] ?? 0) - (frequencies[b] ?? 0));
  const rank = sorted.indexOf(targetNumber) + 1;
  const percentile = rank / NUMBERS.length;

  return { frequency, percentile };
}

type TrendDirection = 'up' | 'down' | 'flat';

function computeTrend(targetNumber: number, draws: DrawResult[]): TrendDirection {
  const recent20 = draws.slice(0, 20);
  const previous20 = draws.slice(20, 40);
  if (previous20.length === 0) return 'flat';

  const recentCount = recent20.filter((d) => d.numbers.includes(targetNumber)).length;
  const previousCount = previous20.filter((d) => d.numbers.includes(targetNumber)).length;

  const recentRate = recentCount / recent20.length;
  const previousRate = previousCount / previous20.length;

  if (recentRate > previousRate) return 'up';
  if (recentRate < previousRate) return 'down';
  return 'flat';
}

function formatDate(isoDate: string): string {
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

export function NumberDetailPopup({ number, draws, onClose }: NumberDetailPopupProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const visible = number !== null;

  const { frequency, appearances, trend } = useMemo(() => {
    if (number === null) {
      return { frequency: 0, appearances: [] as AppearanceRow[], trend: 'flat' as TrendDirection };
    }

    const { frequency: freq } = computePercentile(number, draws);
    const matchingDraws = draws.filter((d) => d.numbers.includes(number));
    const last10: AppearanceRow[] = matchingDraws.slice(0, 10).map((d) => ({
      drawNumber: d.drawNumber,
      dateFormatted: formatDate(d.date),
    }));
    const trendDir = computeTrend(number, draws);

    return { frequency: freq, appearances: last10, trend: trendDir };
  }, [number, draws]);

  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus;
  const trendColor =
    trend === 'up' ? colors.success : trend === 'down' ? colors.danger : colors.textMuted;
  const trendLabel =
    trend === 'up' ? t('analytics.trendingUp') : trend === 'down' ? t('analytics.trendingDown') : t('analytics.steady');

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
              style={{
                width: 54,
                height: 54,
                borderRadius: 27,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  color: colors.primaryText,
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
