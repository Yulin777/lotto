import { useTranslation } from '@/lib/i18n';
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
import { CommonPairsWidget } from './components/commonPairsWidget';
import { MatchHistoryChart } from './components/matchHistoryChart';
import { ProGate } from '@/components/proGate';
import { useEntitlements } from '@/lib/entitlements';
import { PRO_TIME_RANGES } from './types';
import type { TimeRange } from './types';
import { useTheme } from '@/lib/theme';

export function AnalyticsScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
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
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 12, marginBottom: 14 }}>
        <Text
          style={{
            fontSize: 28,
            fontWeight: '600',
            letterSpacing: -0.6,
            color: colors.text,
          }}
        >
          {t('analytics.title')}
        </Text>
      </View>

      {/* Time Range Selector */}
      <View style={{ marginBottom: 16 }}>
        <TimeRangeSelector value={timeRange} onChange={setTimeRange} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32, gap: 18 }}
        showsVerticalScrollIndicator={false}
      >
        <ProGate locked={isProTimeRange && !isPro} feature={t('analytics.fullHistory')}>
          <View style={{ gap: 18 }}>
            {isLoading ? (
              <HeatmapSkeleton />
            ) : (
              <FrequencyHeatmap data={frequencyData} onNumberPress={handleNumberPress} />
            )}

            {!overdueLoading && overdueEntries.length > 0 && (
              <OverdueWidget entries={overdueEntries} />
            )}

            {!isLoading && allDraws.length > 0 && (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <OddEvenChart draws={allDraws} />
                <SumDistributionChart draws={allDraws} />
              </View>
            )}

            {!isLoading && allDraws.length > 0 && (
              <CommonPairsWidget draws={allDraws} />
            )}
          </View>
        </ProGate>

        {hasMatches && <MatchHistoryChart points={points} />}

        {!isLoading && (
          <Text
            style={{
              fontSize: 12,
              color: colors.textMuted,
              textAlign: 'center',
              fontVariant: ['tabular-nums'],
            }}
          >
            {t('analytics.basedOn', { count: frequencyData.totalDraws })}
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
