import { useCallback } from 'react';
import { router } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useFilterStore } from '@/features/sets/filterStore';
import { getActiveFilterCount } from '@/features/sets/types';
import { useSetStore } from '@/features/sets/setStore';
import { useGuruGeneration } from '@/features/sets/useGuruGeneration';
import { useBulkStore } from '@/features/sets/bulkStore';
import {
  FREE_SET_LIMIT,
  FREE_SMART_PICKS_PER_WEEK,
  useEntitlements,
  useRecordSmartPick,
} from '@/lib/entitlements';
import { useFullDrawHistory } from '@/features/results/useFullDrawHistory';
import type { FilterConfig, FilteredSet } from '@/features/sets/types';
import { useTranslation } from '@/lib/i18n';

/**
 * Everything the Expert Pick screen decides, kept out of its layout (#319).
 *
 * The screen used to open with sixty lines of store reads, entitlement arithmetic and
 * three callbacks before the first element, so a change to the layout meant reading all
 * of that to find out what it was rendering. Nothing here changed: the same stores, the
 * same entitlement conditions, the same callbacks in the same order. The screen calls
 * this and renders.
 */
export function useGuruPickScreen() {
  const { t } = useTranslation();
  const config = useFilterStore((s) => s.config);
  const activeCount = getActiveFilterCount(config);

  const { canSmartPick, gateReason, canSaveSet, setCount, setLimit, smartPicksUsed } = useEntitlements();
  const localizedGate = !gateReason
    ? null
    : !canSaveSet
      ? t('guru.gateSetsSaved', { count: setCount, limit: FREE_SET_LIMIT })
      : t('guru.gatePicksUsed', { used: smartPicksUsed ?? FREE_SMART_PICKS_PER_WEEK, limit: FREE_SMART_PICKS_PER_WEEK });
  const recordUsage = useRecordSmartPick();

  const addSet = useSetStore((s) => s.addSet);
  const setBulkSets = useBulkStore((s) => s.setSets);
  const reduceMotion = useReducedMotion();

  const { draws, isLoading: historyLoading, isError: historyError, refetch: refetchHistory } = useFullDrawHistory();

  const handleSave = useCallback(
    (set: FilteredSet, savedConfig: FilterConfig) => {
      if (!canSaveSet) return;
      addSet({
        userId: '',
        numbers: set.numbers,
        strongNumber: set.strongNumber,
        setSize: set.numbers.length as 6 | 8 | 10 | 12,
        isDoubleLotto: false,
        isPinned: false,
        source: 'smart_pick',
        filterConfig: savedConfig,
      });
      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)?.catch?.(() => {}); } catch {}
      router.back();
    },
    [addSet, canSaveSet],
  );

  const handleBulkReady = useCallback(
    (sets: FilteredSet[], bulkConfig: typeof config) => {
      setBulkSets(sets, bulkConfig);
      router.push('/modal/bulkReview');
    },
    [setBulkSets],
  );

  const {
    generatedSet,
    displayedNumbers,
    displayedStrong,
    isGenerating,
    generateError,
    generate,
    generateBulkSets,
    save,
  } = useGuruGeneration({
    config,
    draws,
    reduceMotion,
    canGenerate: canSmartPick,
    recordUsage,
    onSave: handleSave,
    onBulkReady: handleBulkReady,
  });

  const handleGenerate = useCallback(() => generate(t), [generate, t]);
  const handleGenerate20 = useCallback(() => generateBulkSets(t), [generateBulkSets, t]);

  return {
    activeCount,
    canSmartPick,
    canSaveSet,
    setCount,
    setLimit,
    localizedGate,
    draws,
    historyLoading,
    historyError,
    refetchHistory,
    generatedSet,
    displayedNumbers,
    displayedStrong,
    isGenerating,
    generateError,
    handleGenerate,
    handleGenerate20,
    save,
  };
}
