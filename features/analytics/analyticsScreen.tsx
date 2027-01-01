import { useTranslation } from '@/lib/i18n';
import { useState, useCallback } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDraws } from '@/features/results/useDraws';
import { useRangeAnalytics } from './useAnalytics';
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
import { formatCacheDate } from '@/lib/analyticsCache';
import { LoadErrorRetry } from '@/components/loadErrorRetry';

export function AnalyticsScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [timeRange, setTimeRange] = useState<TimeRange>('last_6_months');
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const { latestDraw, pastDraws, isLoading: drawsLoading, isError: drawsError, refetch: refetchDraws } = useDraws();

  const { isPro } = useEntitlements();
  const allDraws = latestDraw ? [latestDraw, ...pastDraws] : pastDraws;

  const {
    data: analytics,
    isLoading: analyticsLoading,
    isError: analyticsError,
    refetch: refetchAnalytics,
  } = useRangeAnalytics(allDraws, timeRange, {
    // Per range, not per user: a free user keeps the offline fallback on the ranges they
    // are entitled to, and loses it only where the numbers must come from the server (#36 review).
    allowLocalFallback: isPro || !PRO_TIME_RANGES.includes(timeRange),
  });
  const [retrying, setRetrying] = useState(false);
  // Stats failed to load and there are no local draws to compute them from (#41).
  const loadFailed = !drawsLoading && !analyticsLoading && analytics.frequency.totalDraws === 0 && (drawsError || analyticsError);
  const retryLoad = useCallback(async () => {
    setRetrying(true);
    try {
      await Promise.all([refetchDraws(), refetchAnalytics()]);
    } finally {
      setRetrying(false);
    }
  }, [refetchDraws, refetchAnalytics]);
  const { points, hasMatches, isError: matchHistoryError, refetch: refetchMatchHistory } = useMatchHistory();

  const isLoading = drawsLoading || analyticsLoading;

  const isProTimeRange = PRO_TIME_RANGES.includes(timeRange);

  const handleNumberPress = useCallback((n: number) => {
    setSelectedNumber(n);
  }, []);

  const handleClosePopup = useCallback(() => {
    setSelectedNumber(null);
  }, []);

  const selectedDetail =
    selectedNumber !== null ? (analytics.numberDetails[selectedNumber] ?? null) : null;

  // Surfaces a stale precomputed cache, which otherwise looks the same as a fresh one (#100).
  const cacheDate = formatCacheDate(analytics.computedAt);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={[]}>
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
        {/* Outside ProGate: a locked range dims its children and blocks touches,
            which would make the retry button unreachable. */}
        {loadFailed && !(isProTimeRange && !isPro) ? (
          <LoadErrorRetry onRetry={retryLoad} retrying={retrying} />
        ) : (
        <ProGate locked={isProTimeRange && !isPro} feature={t('analytics.fullHistory')}>
          <View style={{ gap: 18 }}>
            {isLoading ? (
              <HeatmapSkeleton />
            ) : (
              <FrequencyHeatmap data={analytics.frequency} onNumberPress={handleNumberPress} />
            )}

            {!isLoading && analytics.overdue.length > 0 && (
              <OverdueWidget entries={analytics.overdue} />
            )}

            {!isLoading && analytics.frequency.totalDraws > 0 && (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <OddEvenChart data={analytics.oddEven} />
                <SumDistributionChart buckets={analytics.sumDistribution} />
              </View>
            )}

            {!isLoading && analytics.commonPairs.length > 0 && (
              <CommonPairsWidget pairs={analytics.commonPairs} />
            )}
          </View>
        </ProGate>
        )}

        {hasMatches ? (
          <MatchHistoryChart points={points} />
        ) : matchHistoryError ? (
          <LoadErrorRetry
            onRetry={() => {
              void refetchMatchHistory();
            }}
          />
        ) : null}

        {!isLoading && !loadFailed && (
          <View style={{ gap: 2 }}>
            <Text
              style={{
                fontSize: 12,
                color: colors.textMuted,
                textAlign: 'center',
                fontVariant: ['tabular-nums'],
              }}
            >
              {t('analytics.basedOn', { count: analytics.frequency.totalDraws })}
            </Text>
            {cacheDate !== null && (
              <Text
                testID="analytics-cache-updated"
                style={{
                  fontSize: 11,
                  color: colors.textMuted,
                  textAlign: 'center',
                  fontVariant: ['tabular-nums'],
                }}
              >
                {t('analytics.cacheUpdated', { date: cacheDate })}
              </Text>
            )}
          </View>
        )}
      </ScrollView>

      <NumberDetailPopup
        number={selectedNumber}
        frequencyData={analytics.frequency}
        numberDetail={selectedDetail}
        onClose={handleClosePopup}
      />
    </SafeAreaView>
  );
}
