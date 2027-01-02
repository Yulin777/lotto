import { useMemo, useState, useCallback } from 'react';
import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import * as Haptics from 'expo-haptics';
import { SetCard } from './components/setCard';
import { EmptyState } from './components/emptyState';
import { DeleteConfirmSheet } from './components/deleteConfirmSheet';
import { SyncIndicator } from './components/syncIndicator';
import { useSetStore } from './setStore';
import { useDeleteSet, useTogglePin } from './useSetMutations';
import { useSyncSets } from './useSyncSets';
import { markMatchRevealed, RevealCard, useLatestMatches } from '@/features/reveal';
import type { Match } from '@/lib/types';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { telemetry } from '@/lib/telemetry';
import { LoadErrorRetry } from '@/components/loadErrorRetry';

export function MySetsScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const sets = useSetStore((s) => s.sets);
  const { status: syncStatus } = useSyncSets();

  const setIds = useMemo(() => sets.map((s) => s.id), [sets]);
  const { matchesBySet, isError: matchesError, refetch } = useLatestMatches(setIds);

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [activeReveal, setActiveReveal] = useState<{ setId: string; match: Match } | null>(null);

  const sortedSets = useMemo(
    () =>
      [...sets].sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }),
    [sets],
  );

  const togglePinMutation = useTogglePin();
  const deleteSetMutation = useDeleteSet();

  const handleTogglePin = useCallback(
    (id: string) => {
      const currentSet = sets.find((s) => s.id === id);
      if (!currentSet) return;
      try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)?.catch?.(() => {}); } catch {}
      togglePinMutation.mutate({ id, isPinned: !currentSet.isPinned });
    },
    [sets, togglePinMutation],
  );

  const handleRequestDelete = useCallback((id: string) => {
    setDeleteTargetId(id);
  }, []);

  const handleConfirmDelete = useCallback(() => {
    if (!deleteTargetId) return;
    if (activeReveal?.setId === deleteTargetId) {
      setActiveReveal(null);
    }
    const target = sets.find((s) => s.id === deleteTargetId);
    if (target) deleteSetMutation.mutate(target);
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)?.catch?.(() => {}); } catch {}
    setDeleteTargetId(null);
  }, [deleteTargetId, sets, deleteSetMutation, activeReveal]);

  const handleCancelDelete = useCallback(() => {
    setDeleteTargetId(null);
  }, []);

  const handleReveal = useCallback((setId: string, match: Match) => {
    if (activeReveal) return;
    setActiveReveal({ setId, match });
  }, [activeReveal]);

  const handleRevealComplete = useCallback(async (_setId: string, matchId: string) => {
    const { error } = await markMatchRevealed(matchId);
    if (error) {
      // Invisible to the user (the reveal still closes), so it has to reach
      // telemetry or a stuck `revealed` flag is never learned about (#320).
      console.warn('[MySetsScreen] Failed to mark match revealed:', error.message);
      // Wrap the PostgrestError so Sentry groups on a stable title, with the DB
      // code as a tag (the notificationService/setRepository pattern, #363 review).
      telemetry.captureError(new Error(error.message), {
        tags: { mutation: 'markMatchRevealed', ...(error.code ? { code: error.code } : {}) },
      });
    }
    await refetch();
    setActiveReveal(null);
  }, [refetch]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={[]}>
      {/* Header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          paddingHorizontal: 20,
          paddingTop: 12,
          marginBottom: 12,
        }}
      >
        <Text
          style={{
            fontSize: 28,
            fontWeight: '600',
            letterSpacing: -0.6,
            color: colors.text,
          }}
        >
          {t('mySets.title')}
        </Text>
        {sets.length > 0 && (
          <Text
            style={{
              fontSize: 14,
              fontWeight: '500',
              fontVariant: ['tabular-nums'],
              color: colors.textSecondary,
            }}
          >
            {t('mySets.savedCount', { count: sets.length })}
          </Text>
        )}
      </View>

      <SyncIndicator status={syncStatus} />

      {matchesError && <LoadErrorRetry onRetry={() => void refetch()} />}

      {sets.length === 0 ? (
        <EmptyState />
      ) : (
        <FlashList
          data={sortedSets}
          renderItem={({ item }) => {
            const latestMatch = matchesBySet.get(item.id) ?? null;
            const isRevealing = activeReveal?.setId === item.id;
            const isDimmed = activeReveal !== null && !isRevealing;

            if (isRevealing) {
              return (
                <RevealCard
                  key={`reveal-${activeReveal.match.id}`}
                  set={item}
                  match={activeReveal.match}
                  onComplete={handleRevealComplete}
                />
              );
            }

            return (
              <View style={{ opacity: isDimmed ? 0.5 : 1 }}>
                <SetCard
                  set={item}
                  latestMatch={latestMatch}
                  onTogglePin={handleTogglePin}
                  onDelete={handleRequestDelete}
                  onReveal={handleReveal}
                />
              </View>
            );
          }}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        />
      )}

      <DeleteConfirmSheet
        visible={deleteTargetId !== null}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
      />
    </SafeAreaView>
  );
}
