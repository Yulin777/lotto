import { useTranslation } from '@/lib/i18n';
import { View, Text, Pressable } from 'react-native';
import { HeatmapCell } from './heatmapCell';
import { WidgetHeader } from './cardInfoButton';
import { C } from '@/constants/Colors';
import type { FrequencyData } from '../types';
import { useTheme } from '@/lib/theme';

interface FrequencyHeatmapProps {
  data: FrequencyData;
  onNumberPress?: (number: number) => void;
}

const NUMBERS = Array.from({ length: 37 }, (_, i) => i + 1);
const COLS = 7;
const COLS_PAD_PREFIX = 'pad-';

function computePercentiles(frequencies: Record<number, number>): Map<number, number> {
  const entries = NUMBERS.map((n) => ({ n, freq: frequencies[n] ?? 0 }));
  const sorted = [...entries].sort((a, b) => a.freq - b.freq);
  const percentiles = new Map<number, number>();
  for (let i = 0; i < sorted.length; i++) {
    percentiles.set(sorted[i].n, (i + 1) / sorted.length);
  }
  return percentiles;
}

export function FrequencyHeatmap({ data, onNumberPress }: FrequencyHeatmapProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const percentiles = computePercentiles(data.frequencies);

  const rows: number[][] = [];
  for (let i = 0; i < NUMBERS.length; i += COLS) {
    rows.push(NUMBERS.slice(i, i + COLS));
  }

  return (
    <View>
      <WidgetHeader
        title={t('analytics.heatmap')}
        description={t('analytics.heatmapDesc')}
        right={<Text style={{ fontSize: 12, color: colors.textMuted, fontVariant: ['tabular-nums'] }}>1–37</Text>}
      />
      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: colors.border,
          padding: 12,
        }}
      >
        {rows.map((row, rowIdx) => (
          <View
            key={rowIdx}
            style={{
              flexDirection: 'row',
              direction: 'ltr',
              justifyContent: 'space-between',
            }}
          >
            {Array.from({ length: COLS }, (_, colIdx) => {
              const n = row[colIdx];
              if (n === undefined) {
                return <View key={COLS_PAD_PREFIX + colIdx} style={{ flex: 1 }} />;
              }
              return (
                <View
                  key={n}
                  style={{ flex: 1, alignItems: 'center', paddingVertical: 3 }}
                >
                  <Pressable
                    onPress={() => onNumberPress?.(n)}
                    accessibilityRole="button"
                    style={{ alignItems: 'center', justifyContent: 'center' }}
                  >
                    <HeatmapCell
                      number={n}
                      frequency={data.frequencies[n] ?? 0}
                      percentile={percentiles.get(n) ?? 0}
                      totalDraws={data.totalDraws}
                    />
                  </Pressable>
                </View>
              );
            })}
          </View>
        ))}

        {/* Legend */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingHorizontal: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.cold }} />
            <Text style={{ fontSize: 11.5, color: colors.textMuted }}>{t('analytics.cold')}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.hot }} />
            <Text style={{ fontSize: 11.5, color: colors.textMuted }}>{t('analytics.hot')}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}
