import { useState, useCallback } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { C } from '@/constants/Colors';
import { useIsDark } from '@/lib/useIsDark';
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
import { CommonPairsWidget } from './components/commonPairsWidget';
import { MatchHistoryChart } from './components/matchHistoryChart';
import { ProGate } from '@/components/proGate';
import { useEntitlements } from '@/lib/entitlements';
import { PRO_TIME_RANGES } from './types';
import type { TimeRange } from './types';

export function AnalyticsScreen() {
  const isDark = useIsDark();
  const [timeRange, setTimeRange] = useState<TimeRange>('last_30_days');
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const { latestDraw, pastDraws, isLoading: drawsLoading } = useDraws();

  const allDraws = latestDraw ? [latestDraw, ...pastDraws] : pastDraws;

  const { data: frequencyData, isLoading: freqLoading } = useFrequencyData(allDraws, timeRange);
  const { entries: overdueEntries, isLoading: overdueLoading } = useOverdueData(allDraws);
  const { points, hasMatches } = useMatchHistory();

  const isLoading = drawsLoading || freqLoading;

  const { isPro } = useEntitlements();
  const isProTimeRange = PRO_TIME_RANGES.includes(timeRange);

  const handleNumberPress = useCallback((n: number) => {
    setSelectedNumber(n);
  }, []);

  const handleClosePopup = useCallback(() => {
    setSelectedNumber(null);
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: isDark ? C.bgDark : C.bg }} edges={['top']}>
      {/* Header */}
      <View style={{ paddingHorizontal: 16, marginTop: 8, marginBottom: 16 }}>
        <Text style={{ fontSize: 24, fontWeight: '700', color: isDark ? '#F0F0F5' : C.text }}>
          Analytics
        </Text>
      </View>

      {/* Time Range Selector */}
      <View style={{ marginBottom: 20 }}>
        <TimeRangeSelector value={timeRange} onChange={setTimeRange} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32, gap: 20 }}
      >
        <ProGate locked={isProTimeRange && !isPro} feature="Full analytics history">
          {/* Frequency Heatmap */}
          {isLoading ? (
            <HeatmapSkeleton />
          ) : (
            <FrequencyHeatmap data={frequencyData} onNumberPress={handleNumberPress} />
          )}

          {/* Overdue Numbers */}
          {!overdueLoading && overdueEntries.length > 0 && (
            <OverdueWidget entries={overdueEntries} />
          )}

          {/* Odd/Even + Sum Distribution side by side */}
          {!isLoading && allDraws.length > 0 && (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <OddEvenChart draws={allDraws} />
              <SumDistributionChart draws={allDraws} />
            </View>
          )}

          {/* Common Pairs */}
          {!isLoading && allDraws.length > 0 && (
            <CommonPairsWidget draws={allDraws} />
          )}
        </ProGate>

        {/* Match History */}
        {hasMatches && (
          <MatchHistoryChart points={points} />
        )}

        {/* Draw count */}
        {!isLoading && (
          <Text style={{ fontSize: 12, color: C.textMuted, textAlign: 'center' }}>
            Based on {frequencyData?.totalDraws ?? 0} draws
          </Text>
        )}
      </ScrollView>

      <NumberDetailPopup
        number={selectedNumber}
        draws={allDraws}
        onClose={handleClosePopup}
      />
    </SafeAreaView>
  );
}
