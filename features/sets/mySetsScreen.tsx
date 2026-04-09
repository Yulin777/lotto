import { useMemo, useState, useCallback } from 'react';
import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import * as Haptics from 'expo-haptics';
import { SetCard } from './components/setCard';
import { EmptyState } from './components/emptyState';
import { DeleteConfirmSheet } from './components/deleteConfirmSheet';
import { SyncIndicator } from './components/syncIndicator';
import { useSetStore, updatePinInSupabase } from './setStore';
import { useSyncSets } from './useSyncSets';
import { useLatestMatches } from '../reveal/useLatestMatches';
import { RevealCard } from '../reveal/components/revealCard';
import { supabase } from '@/lib/supabase';
import type { Match } from '@/lib/types';

export function MySetsScreen() {
  const sets = useSetStore((s) => s.sets);
  const togglePin = useSetStore((s) => s.togglePin);
  const removeSet = useSetStore((s) => s.removeSet);
  const { status: syncStatus } = useSyncSets();

  const setIds = useMemo(() => sets.map((s) => s.id), [sets]);
  const { matchesBySet, refetch } = useLatestMatches(setIds);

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

  const handleTogglePin = useCallback(
    (id: string) => {
      const currentSet = sets.find((s) => s.id === id);
      togglePin(id);
      try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
      if (currentSet) {
        updatePinInSupabase(id, !currentSet.isPinned);
      }
    },
    [sets, togglePin],
  );

  const handleRequestDelete = useCallback((id: string) => {
    setDeleteTargetId(id);
  }, []);

  const handleConfirmDelete = useCallback(() => {
    if (!deleteTargetId) return;
    // Clear active reveal if deleting the set being revealed
    if (activeReveal?.setId === deleteTargetId) {
      setActiveReveal(null);
    }
    removeSet(deleteTargetId);
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}
    // Supabase delete handled by sync via pendingDeletes
    setDeleteTargetId(null);
  }, [deleteTargetId, removeSet, activeReveal]);

  const handleCancelDelete = useCallback(() => {
    setDeleteTargetId(null);
  }, []);

  const handleReveal = useCallback((setId: string, match: Match) => {
    if (activeReveal) return; // prevent rapid taps during active reveal
    setActiveReveal({ setId, match });
  }, [activeReveal]);

  const handleRevealComplete = useCallback(async (_setId: string, matchId: string) => {
    const { error } = await supabase
      .from('matches')
      .update({ revealed: true })
      .eq('id', matchId);
    if (error) {
      console.warn('[MySetsScreen] Failed to mark match revealed:', error.message);
    }
    await refetch();
    setActiveReveal(null);
  }, [refetch]);

  return (
    <SafeAreaView className="flex-1 bg-bg dark:bg-bg-dark" edges={['top']}>
      {/* Header */}
      <View className="flex-row items-center justify-between px-screenPadding mt-2 mb-sectionGap">
        <Text className="text-heading text-text dark:text-text-dark">
          My Sets
        </Text>
        {sets.length > 0 && (
          <Text className="text-subheading text-textSecondary dark:text-textSecondary-dark">
            {sets.length}
          </Text>
        )}
      </View>

      {/* Sync Status */}
      <SyncIndicator status={syncStatus} />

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
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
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
