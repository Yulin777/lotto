import React from 'react';
import { View, Text } from 'react-native';

interface HeatmapCellProps {
  number: number;
  frequency: number;
  percentile: number; // 0-1, based on rank among all 37 numbers
  totalDraws: number;
}

export const HeatmapCell = React.memo(function HeatmapCell({
  number,
  frequency,
  percentile,
  totalDraws,
}: HeatmapCellProps) {
  let bgColor: string;
  if (frequency === 0) bgColor = '#9CA3AF';
  else if (percentile >= 0.8) bgColor = '#EF4444';
  else if (percentile >= 0.6) bgColor = '#F97316';
  else if (percentile >= 0.4) bgColor = '#EAB308';
  else if (percentile >= 0.2) bgColor = '#6366F1';
  else bgColor = '#312E81';

  return (
    <View
      accessible
      accessibilityLabel={`Number ${number}, appeared ${frequency} times`}
      style={{
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: bgColor,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: frequency === 0 ? '#4B5563' : 'white',
          fontFamily: 'Courier',
          fontWeight: '600',
          fontSize: 14,
        }}
      >
        {number}
      </Text>
    </View>
  );
});
