import { View, Text, Pressable } from 'react-native';
import { useIsDark } from '@/lib/useIsDark';
import { HeatmapCell } from './heatmapCell';
import { WidgetHeader } from './cardInfoButton';
import { C } from '@/constants/Colors';
import type { FrequencyData } from '../types';

interface FrequencyHeatmapProps {
  data: FrequencyData;
  onNumberPress?: (number: number) => void;
}

const NUMBERS = Array.from({ length: 37 }, (_, i) => i + 1);
const COLS = 7;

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
  const isDark = useIsDark();
  const percentiles = computePercentiles(data.frequencies);

  // Group into rows of 7
  const rows: number[][] = [];
  for (let i = 0; i < NUMBERS.length; i += COLS) {
    rows.push(NUMBERS.slice(i, i + COLS));
  }

  return (
    <View>
      <WidgetHeader
        title="Frequency Heatmap"
        description="Shows how often each number (1-37) was drawn. Red = hot (drawn often), blue = cold (drawn rarely). Tap a number for details."
        right={<Text style={{ fontSize: 12, color: C.textMuted }}>1-37</Text>}
      />
      <View
        style={{
          backgroundColor: isDark ? C.surfaceDark : C.surface,
          borderRadius: 12,
          padding: 12,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: isDark ? 0 : 0.05,
          shadowRadius: 4,
          elevation: isDark ? 0 : 1,
        }}
      >

      {rows.map((row, rowIdx) => (
        <View key={rowIdx} style={{ flexDirection: 'row' }}>
          {row.map((n) => (
            <Pressable
              key={n}
              onPress={() => onNumberPress?.(n)}
              accessibilityRole="button"
              style={{ flex: 1, alignItems: 'center', maxWidth: `${100 / COLS}%` }}
            >
              <HeatmapCell
                number={n}
                frequency={data.frequencies[n] ?? 0}
                percentile={percentiles.get(n) ?? 0}
                totalDraws={data.totalDraws}
              />
            </Pressable>
          ))}
        </View>
      ))}

      {/* Legend */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingHorizontal: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.cold }} />
          <Text style={{ fontSize: 11, color: C.textMuted }}>Cold</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.hot }} />
          <Text style={{ fontSize: 11, color: C.textMuted }}>Hot</Text>
        </View>
      </View>
      </View>
    </View>
  );
}
