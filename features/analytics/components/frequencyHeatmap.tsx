import { View, Pressable } from 'react-native';
import { HeatmapCell } from './heatmapCell';
import type { FrequencyData } from '../types';

interface FrequencyHeatmapProps {
  data: FrequencyData;
  onNumberPress?: (number: number) => void;
}

const NUMBERS = Array.from({ length: 37 }, (_, i) => i + 1);

function computePercentiles(frequencies: Record<number, number>): Map<number, number> {
  const entries = NUMBERS.map((n) => ({ n, freq: frequencies[n] ?? 0 }));
  // Sort ascending by frequency
  const sorted = [...entries].sort((a, b) => a.freq - b.freq);
  const percentiles = new Map<number, number>();
  for (let i = 0; i < sorted.length; i++) {
    // Rank-based percentile: position / total
    percentiles.set(sorted[i].n, (i + 1) / sorted.length);
  }
  return percentiles;
}

export function FrequencyHeatmap({ data, onNumberPress }: FrequencyHeatmapProps) {
  const percentiles = computePercentiles(data.frequencies);

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
      {NUMBERS.map((n) => (
        <Pressable
          key={n}
          onPress={() => onNumberPress?.(n)}
          accessibilityRole="button"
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
  );
}
