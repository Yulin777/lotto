import { useState, useCallback, useMemo, useRef } from 'react';
import { View, Text, RefreshControl, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import { C } from '@/constants/Colors';
import { isDrawDay, isResultStale } from '@/lib/drawSchedule';
import type { DrawResult } from '@/lib/types';
import { useDraws } from './useDraws';
import { useJackpot } from './useJackpot';
import { useUIStore } from '@/features/ui/uiStore';
import { JackpotCard } from './components/jackpotCard';
import { DrawCard } from './components/drawCard';
import { ResultsDropCard } from './components/resultsDropCard';
import { DrawCardSkeleton } from './components/drawCardSkeleton';
import { PulsingPlaceholder } from './components/pulsingPlaceholder';
import { PrizeTierTable } from './components/prizeTierTable';

export function ResultsScreen() {
  const isDark = useColorScheme() === 'dark';
  const { jackpot, drawNumber: jackpotDrawNumber, displayDate, isLoading: jackpotLoading, refetch: refetchJackpot } = useJackpot();
  const { latestDraw, pastDraws, isLoading: drawsLoading, refetch: refetchDraws } = useDraws();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refetchDraws(), refetchJackpot()]);
    setRefreshing(false);
  }, [refetchDraws, refetchJackpot]);

  const isLoading = drawsLoading;

  const renderItem = useCallback(({ item }: { item: DrawResult }) => (
    <DrawCard draw={item} />
  ), []);

  const keyExtractor = useCallback((item: DrawResult) => String(item.drawNumber), []);

  const lastDropDrawNumber = useUIStore((s) => s.lastResultsDropDrawNumber);
  const setLastDropDrawNumber = useUIStore((s) => s.setLastResultsDropDrawNumber);

  const now = new Date();
  const drawDay = isDrawDay(now);
  const stale = latestDraw ? isResultStale(latestDraw.date, now) : false;
  const showPlaceholder = drawDay && (!latestDraw || stale);

  // Track which draw number is currently animating. Once set, it stays
  // until a newer draw arrives, preventing the store update from cancelling
  // the animation mid-flight.
  const droppingRef = useRef<number | null>(null);

  const shouldAnimateDrop =
    !!latestDraw && latestDraw.drawNumber !== lastDropDrawNumber;

  if (shouldAnimateDrop && latestDraw && droppingRef.current !== latestDraw.drawNumber) {
    droppingRef.current = latestDraw.drawNumber;
    // Eagerly persist so navigating away won't replay
    setLastDropDrawNumber(latestDraw.drawNumber);
  }

  // Show the animated card while this draw is being dropped
  const showDrop = droppingRef.current === latestDraw?.drawNumber;

  const headerData = useMemo(() => ({
    jackpot,
    jackpotDrawNumber,
    displayDate,
    jackpotLoading,
    latestDraw,
    pastDrawsCount: pastDraws.length,
    isLoading,
    isDark,
    showPlaceholder,
    showDrop,
  }), [jackpot, jackpotDrawNumber, displayDate, jackpotLoading, latestDraw, pastDraws.length, isLoading, isDark, showPlaceholder, showDrop]);

  const ListHeader = useCallback(() => (
    <View>
      <JackpotCard
        jackpot={headerData.jackpot}
        drawNumber={headerData.jackpotDrawNumber}
        displayDate={headerData.displayDate}
        isLoading={headerData.jackpotLoading}
      />

      {headerData.isLoading ? (
        <View>
          <DrawCardSkeleton />
          <DrawCardSkeleton />
          <DrawCardSkeleton />
        </View>
      ) : headerData.showPlaceholder ? (
        <View>
          <PulsingPlaceholder />
          {headerData.latestDraw && (
            <>
              <Text style={{
                fontSize: 14,
                fontWeight: '600',
                color: headerData.isDark ? '#9CA3AF' : C.textSecondary,
                marginBottom: 8,
              }}>
                Previous Draw
              </Text>
              <DrawCard draw={headerData.latestDraw} />
            </>
          )}
          {headerData.pastDrawsCount > 0 && (
            <Text style={{
              fontSize: 14,
              fontWeight: '600',
              color: headerData.isDark ? '#9CA3AF' : C.textSecondary,
              marginTop: 4,
              marginBottom: 8,
            }}>
              Past Draws
            </Text>
          )}
        </View>
      ) : headerData.latestDraw ? (
        <View>
          <Text style={{
            fontSize: 14,
            fontWeight: '600',
            color: headerData.isDark ? '#9CA3AF' : C.textSecondary,
            marginBottom: 8,
          }}>
            Latest Draw
          </Text>
          {headerData.showDrop ? (
            <ResultsDropCard draw={headerData.latestDraw} />
          ) : (
            <DrawCard draw={headerData.latestDraw} />
          )}
          {headerData.pastDrawsCount > 0 && (
            <Text style={{
              fontSize: 14,
              fontWeight: '600',
              color: headerData.isDark ? '#9CA3AF' : C.textSecondary,
              marginTop: 4,
              marginBottom: 8,
            }}>
              Past Draws
            </Text>
          )}
        </View>
      ) : (
        <View style={{ alignItems: 'center', paddingVertical: 24 }}>
          <Text style={{ fontSize: 16, color: headerData.isDark ? '#9CA3AF' : C.textSecondary }}>
            No draw results yet
          </Text>
        </View>
      )}
    </View>
  ), [headerData]);

  return (
    <SafeAreaView className="flex-1 bg-bg dark:bg-bg-dark" edges={['top']}>
      <View style={{ flex: 1, paddingHorizontal: 16 }}>
        <FlashList
          data={isLoading ? [] : pastDraws}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          ListHeaderComponent={ListHeader}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListFooterComponent={!isLoading ? PrizeTierTable : undefined}
          ListEmptyComponent={
            !isLoading && pastDraws.length === 0 ? null : undefined
          }
          contentContainerStyle={{ paddingTop: 16, paddingBottom: 24 }}
        />
      </View>
    </SafeAreaView>
  );
}
