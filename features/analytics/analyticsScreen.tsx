import { useState, useCallback } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDraws } from '@/features/results/useDraws';
import { useFrequencyData } from './useAnalytics';
import { useOverdueData } from './useOverdueData';
import { useMatchHistory } from './useMatchHistory';
import { FrequencyHeatmap } from './components/frequencyHeatmap';
import { TimeRangeSelector } from './components/timeRangeSelector';
import { HeatmapSkeleton } from './components/heatmapSkeleton';
import { NumberDetailPopup } from './components/numberDetailPopup';
import { OverdueWidget } from './components/overdueWidget';
import { OddEvenChart } from './components/oddEvenChart';
import { SumDistributionChart } from './components/sumDistributionChart';
import { MatchHistoryChart } from './components/matchHistoryChart';
import { ProGate } from '@/components/proGate';
import { useEntitlements } from '@/lib/entitlements';
import { PRO_TIME_RANGES } from './types';
import type { TimeRange } from './types';

const LEGEND_ITEMS = [
  { color: '#EF4444', label: 'Hot' },
  { color: '#F97316', label: 'Warm' },
  { color: '#EAB308', label: 'Average' },
  { color: '#6366F1', label: 'Cool' },
  { color: '#312E81', label: 'Cold' },
] as const;

export function AnalyticsScreen() {
  const [timeRange, setTimeRange] = useState<TimeRange>('last_30_days');
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const { latestDraw, pastDraws, isLoading: drawsLoading } = useDraws();

  // Combine all draws for analytics
  const allDraws = latestDraw ? [latestDraw, ...pastDraws] : pastDraws;

  const { data: frequencyData, isLoading: freqLoading } = useFrequencyData(allDraws, timeRange);
  const { entries: overdueEntries, isLoading: overdueLoading } = useOverdueData(allDraws);
  const { points, hasMatches } = useMatchHistory();

  const isLoading = drawsLoading || freqLoading;

  const { isPro, allowedTimeRanges } = useEntitlements();
  const isProTimeRange = PRO_TIME_RANGES.includes(timeRange);

  const handleNumberPress = useCallback((n: number) => {
    setSelectedNumber(n);
  }, []);

  const handleClosePopup = useCallback(() => {
    setSelectedNumber(null);
  }, []);

  return (
    <SafeAreaView className="flex-1 bg-bg dark:bg-bg-dark" edges={['top']}>
      {/* Header */}
      <View className="px-screenPadding mt-2 mb-sectionGap">
        <Text className="text-heading text-text dark:text-text-dark">
          Analytics
        </Text>
      </View>

      {/* Time Range Selector */}
      <View className="mb-sectionGap">
        <TimeRangeSelector value={timeRange} onChange={setTimeRange} />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
      >
        <ProGate locked={isProTimeRange && !isPro} feature="Full analytics history">
          {/* Frequency Heatmap */}
          <View className="mb-sectionGap">
            <Text className="text-subheading text-text dark:text-text-dark mb-3">
              Number Frequency
            </Text>
            {isLoading ? (
              <HeatmapSkeleton />
            ) : (
              <FrequencyHeatmap data={frequencyData} onNumberPress={handleNumberPress} />
            )}
          </View>

          {/* Legend */}
          <View
            className="mb-sectionGap"
            style={{ flexDirection: 'row', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}
          >
            {LEGEND_ITEMS.map(({ color, label }) => (
              <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color }} />
                <Text className="text-caption text-textSecondary dark:text-textSecondary-dark">
                  {label}
                </Text>
              </View>
            ))}
          </View>

          {/* Overdue Widget */}
          {!overdueLoading && overdueEntries.length > 0 && (
            <View className="mb-sectionGap">
              <OverdueWidget entries={overdueEntries} />
            </View>
          )}

          {/* Odd/Even Distribution */}
          {!isLoading && allDraws.length > 0 && (
            <View className="mb-sectionGap">
              <OddEvenChart draws={allDraws} />
            </View>
          )}

          {/* Sum Distribution */}
          {!isLoading && allDraws.length > 0 && (
            <View className="mb-sectionGap">
              <SumDistributionChart draws={allDraws} />
            </View>
          )}
        </ProGate>

        {/* Match History — always visible (personal data, not time-range gated) */}
        {hasMatches && (
          <View className="mb-sectionGap">
            <MatchHistoryChart points={points} />
          </View>
        )}

        {/* Draw count info */}
        {!isLoading && (
          <Text className="text-caption text-textMuted dark:text-textMuted-dark text-center">
            Based on {frequencyData?.totalDraws ?? 0} draws
          </Text>
        )}
      </ScrollView>

      {/* Number Detail Popup */}
      <NumberDetailPopup
        number={selectedNumber}
        draws={allDraws}
        onClose={handleClosePopup}
      />
    </SafeAreaView>
  );
}
