import React from 'react';
import { View, Text } from 'react-native';

interface HeatmapCellProps {
  number: number;
  frequency: number;
  percentile: number; // 0-1, based on rank among all 37 numbers
  totalDraws: number;
}

function getColor(percentile: number, frequency: number): { bg: string; text: string } {
  if (frequency === 0) return { bg: '#E5E7EB', text: '#9CA3AF' };
  if (percentile >= 0.8) return { bg: '#DC2626', text: 'white' };
  if (percentile >= 0.6) return { bg: '#F87171', text: 'white' };
  if (percentile >= 0.4) return { bg: '#FCA5A5', text: '#7F1D1D' };
  if (percentile >= 0.2) return { bg: '#BFDBFE', text: '#1E3A5F' };
  return { bg: '#93C5FD', text: '#1E3A5F' };
}

function getSize(percentile: number): number {
  // Larger circles for more extreme frequencies
  if (percentile >= 0.8) return 42;
  if (percentile >= 0.6) return 38;
  if (percentile >= 0.4) return 36;
  if (percentile >= 0.2) return 38;
  return 42;
}

export const HeatmapCell = React.memo(function HeatmapCell({
  number,
  frequency,
  percentile,
  totalDraws,
}: HeatmapCellProps) {
  const { bg, text } = getColor(percentile, frequency);
  const size = frequency === 0 ? 34 : getSize(percentile);

  return (
    <View
      accessible
      accessibilityLabel={`Number ${number}, appeared ${frequency} times`}
      style={{
        width: 44,
        height: 44,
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
