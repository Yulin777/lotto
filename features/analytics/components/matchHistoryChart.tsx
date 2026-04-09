import React from 'react';
import { View, Text } from 'react-native';
import type { MatchHistoryPoint } from '../useMatchHistory';

interface MatchHistoryChartProps {
  points: MatchHistoryPoint[];
}

const MAX_BAR_HEIGHT = 100;
const MAX_MATCH = 6;
const MAX_VISIBLE_POINTS = 20;

function getBarColor(matchCount: number): string {
  if (matchCount >= 4) return '#F59E0B'; // gold
  if (matchCount >= 2) return '#6366F1'; // indigo
  return '#A1A1AA'; // grey
}

function computeTrendText(points: MatchHistoryPoint[]): string | null {
  if (points.length < 2) return null;

  const last5 = points.slice(-5);
  const previous = points.slice(-10, -5);

  if (previous.length === 0) return null;

  const avgRecent = last5.reduce((sum, p) => sum + p.matchCount, 0) / last5.length;
  const avgPrevious = previous.reduce((sum, p) => sum + p.matchCount, 0) / previous.length;

  if (avgPrevious === 0) {
    if (avgRecent > 0) return 'Your match rate is improving';
    return 'steady';
  }

  const change = ((avgRecent - avgPrevious) / avgPrevious) * 100;

  if (Math.abs(change) < 5) return 'Your match rate is steady';
  if (change > 0) return `Your match rate improved ${Math.round(change)}% recently`;
  return `Your match rate is down ${Math.round(Math.abs(change))}% recently`;
}

export const MatchHistoryChart = React.memo(function MatchHistoryChart({
  points,
}: MatchHistoryChartProps) {
  if (points.length === 0) {
    return (
      <View className="mt-4">
        <Text className="text-base font-semibold text-zinc-800 dark:text-zinc-200 mb-3">
          Your Match History
        </Text>
        <Text className="text-sm text-zinc-500 dark:text-zinc-400">No data</Text>
      </View>
    );
  }

  const visiblePoints = points.slice(-MAX_VISIBLE_POINTS);
  const trendText = computeTrendText(points);

  return (
    <View className="mt-4">
      <Text className="text-base font-semibold text-zinc-800 dark:text-zinc-200 mb-3">
        Your Match History
      </Text>

      {/* Bar chart */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          height: MAX_BAR_HEIGHT,
          gap: 3,
        }}
      >
        {visiblePoints.map((point, idx) => {
          const barHeight =
            point.matchCount > 0
              ? Math.max((point.matchCount / MAX_MATCH) * MAX_BAR_HEIGHT, 4)
              : 2;

          return (
            <View
              key={`${point.drawNumber}-${idx}`}
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'flex-end',
              }}
            >
              <View
                style={{
                  width: '70%',
                  height: barHeight,
                  backgroundColor: getBarColor(point.matchCount),
                  borderRadius: 2,
                }}
              />
            </View>
          );
        })}
      </View>

      {/* X-axis labels: show every 5th draw number */}
      <View style={{ flexDirection: 'row', gap: 3, marginTop: 4 }}>
        {visiblePoints.map((point, idx) => (
          <View key={`label-${point.drawNumber}-${idx}`} style={{ flex: 1, alignItems: 'center' }}>
            {idx % 5 === 0 ? (
              <Text
                style={{
                  fontSize: 8,
                  color: '#A1A1AA',
                  textAlign: 'center',
                }}
                numberOfLines={1}
              >
                {point.drawNumber}
              </Text>
            ) : (
              <View />
            )}
          </View>
        ))}
      </View>

      {/* Trend text */}
      {trendText && (
        <Text className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 text-center">
          {trendText}
        </Text>
      )}
    </View>
  );
});
