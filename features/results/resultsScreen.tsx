import { useState, useCallback, useEffect, useMemo } from 'react';
import { View, Text, RefreshControl, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import { isDrawDay, isResultStale } from '@/lib/drawSchedule';
import type { DrawResult } from '@/lib/types';
import { useDraws } from './useDraws';
import { useJackpot } from './useJackpot';
import { isJackpotStale } from '@/lib/jackpotFormat';
import { useUIStore } from '@/features/ui/uiStore';
import { JackpotCard } from './components/jackpotCard';
import { DrawCard } from './components/drawCard';
import { ResultsDropCard } from './components/resultsDropCard';
import { ResultsLoadingBar } from './components/resultsLoadingBar';
import { PulsingPlaceholder } from './components/pulsingPlaceholder';
import { PrizeTierTable } from './components/prizeTierTable';
import { SystematicTicketsCard } from './components/systematicTicketsCard';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { useNow } from '@/lib/useNow';
import { WebPullToRefresh } from './components/webPullToRefresh';
import { LoadErrorRetry } from '@/components/loadErrorRetry';
import { StaleResultsBanner } from '@/components/staleResultsBanner';

export function ResultsScreen() {
  const { colors } = useTheme();
  const { t, isRTL } = useTranslation();
  const { jackpot: storedJackpot, drawNumber: storedJackpotDrawNumber, displayDate, isLoading: jackpotLoading, isError: jackpotError, refetch: refetchJackpot } = useJackpot();
  const { latestDraw, pastDraws, isLoading: drawsLoading, isError: drawsError, isStale: drawsStale, refetch: refetchDraws } = useDraws();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchDraws(), refetchJackpot()]);
    } finally {
      setRefreshing(false);
    }
  }, [refetchDraws, refetchJackpot]);

  const isLoading = drawsLoading;
  // Hide a jackpot announced for a draw whose results are already stored.
  const jackpotIsStale = storedJackpot != null && isJackpotStale(storedJackpotDrawNumber, latestDraw?.drawNumber ?? null);
  const jackpot = jackpotIsStale ? null : storedJackpot;
  const jackpotDrawNumber = jackpotIsStale || storedJackpotDrawNumber == null ? null : String(storedJackpotDrawNumber);

  const renderItem = useCallback(({ item }: { item: DrawResult }) => (
    <DrawCard draw={item} />
  ), []);

  const keyExtractor = useCallback((item: DrawResult) => String(item.drawNumber), []);

  const lastDropDrawNumber = useUIStore((s) => s.lastResultsDropDrawNumber);
  const setLastDropDrawNumber = useUIStore((s) => s.setLastResultsDropDrawNumber);

  const now = useNow();
  const drawDay = isDrawDay(now);
  const stale = latestDraw ? isResultStale(latestDraw.date, now) : false;
  const showPlaceholder = drawDay && (!latestDraw || stale);

  // The drop plays once per new draw. This used to write a ref and call
  // setLastDropDrawNumber() during render; it is an effect keyed on the draw
  // number now (#97).
  const [dropDrawNumber, setDropDrawNumber] = useState<number | null>(null);

  useEffect(() => {
    if (!latestDraw) return;
    if (latestDraw.drawNumber === lastDropDrawNumber) return;
    setDropDrawNumber(latestDraw.drawNumber);
    setLastDropDrawNumber(latestDraw.drawNumber);
  }, [latestDraw, lastDropDrawNumber, setLastDropDrawNumber]);

  const showDrop = !!latestDraw && dropDrawNumber === latestDraw.drawNumber;

  const headerData = useMemo(() => ({
    jackpot,
    jackpotDrawNumber,
    displayDate,
    jackpotLoading,
    latestDraw,
    pastDrawsCount: pastDraws.length,
    isLoading,
    colors,
    showPlaceholder,
    showDrop,
    drawsError,
    drawsLoading,
    onRetry: onRefresh,
    refreshing,
  }), [jackpot, jackpotDrawNumber, displayDate, jackpotLoading, latestDraw, pastDraws.length, isLoading, colors, showPlaceholder, showDrop, drawsError, drawsLoading, onRefresh, refreshing]);

  const sectionLabelStyle = {
    fontSize: 12,
    fontWeight: '600' as const,
    letterSpacing: 0.6,
    textTransform: 'uppercase' as const,
    color: headerData.colors.textMuted,
    marginBottom: 8,
    // rtl-allow -- RTL-aware: picks the physical side that is the text start
    ...(isRTL ? { marginRight: 2 } : { marginLeft: 2 }),
  };

  const ListHeader = useCallback(() => (
    <View>
      <Text
        style={{
          fontSize: 28,
          fontWeight: '600',
          letterSpacing: -0.6,
          color: headerData.colors.text,
          marginBottom: 16,
        }}
      >
        {t('results.title')}
      </Text>

      <JackpotCard
        jackpot={headerData.jackpot}
        drawNumber={headerData.jackpotDrawNumber}
        displayDate={headerData.displayDate}
        isLoading={headerData.jackpotLoading}
      />

      {jackpotError && !jackpotLoading && (
        <LoadErrorRetry
          message={t('results.jackpotLoadFailed')}
          onRetry={() => {
            void refetchJackpot();
          }}
        />
      )}

      {headerData.drawsError && !headerData.drawsLoading && !headerData.latestDraw ? (
        <LoadErrorRetry onRetry={headerData.onRetry} retrying={headerData.refreshing} />
      ) : headerData.isLoading ? null : headerData.showPlaceholder ? (
        <View>
          <PulsingPlaceholder />
          {headerData.latestDraw && (
            <>
              <Text style={sectionLabelStyle}>{t('results.previousDraw')}</Text>
              <DrawCard draw={headerData.latestDraw} />
            </>
          )}
          {headerData.pastDrawsCount > 0 && (
            <Text style={[sectionLabelStyle, { marginTop: 8 }]}>{t('results.pastDraws')}</Text>
          )}
        </View>
      ) : headerData.latestDraw ? (
        <View>
          <Text style={sectionLabelStyle}>{t('results.latestDraw')}</Text>
          {headerData.showDrop ? (
            <ResultsDropCard draw={headerData.latestDraw} />
          ) : (
            <DrawCard draw={headerData.latestDraw} />
          )}
          {headerData.pastDrawsCount > 0 && (
            <Text style={[sectionLabelStyle, { marginTop: 8 }]}>{t('results.pastDraws')}</Text>
          )}
        </View>
      ) : (
        <View style={{ alignItems: 'center', paddingVertical: 32 }}>
          <Text style={{ fontSize: 15, color: headerData.colors.textSecondary }}>
            {t('results.noResults')}
          </Text>
        </View>
      )}
    </View>
  ), [headerData, t]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={[]}>
      {(isLoading || jackpotLoading) && <ResultsLoadingBar />}
      {drawsStale && <StaleResultsBanner />}
      <ListContainer refreshing={refreshing} onRefresh={onRefresh}>
      <View style={{ flex: 1, paddingHorizontal: 16 }}>
        <FlashList
          data={isLoading ? [] : pastDraws}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          ListHeaderComponent={ListHeader}
          refreshControl={Platform.OS === 'web' ? undefined : (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
              progressBackgroundColor={colors.surface}
            />
          )}
          ListFooterComponent={
            !isLoading ? (
              <View>
                <PrizeTierTable drawNumber={latestDraw?.drawNumber ?? null} />
                <SystematicTicketsCard drawNumber={latestDraw?.drawNumber ?? null} />
              </View>
            ) : undefined
          }
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 28 }}
        />
      </View>
      </ListContainer>
    </SafeAreaView>
  );
}

function ListContainer({
  refreshing,
  onRefresh,
  children,
}: {
  refreshing: boolean;
  onRefresh: () => void;
  children: React.ReactNode;
}) {
  if (Platform.OS !== 'web') return <>{children}</>;
  return (
    <WebPullToRefresh refreshing={refreshing} onRefresh={onRefresh}>
      {children}
    </WebPullToRefresh>
  );
}
