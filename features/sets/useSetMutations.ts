import { useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { showAlert } from '@/lib/alert';
import { useTranslation } from '@/lib/i18n';
import { useSetStore } from './setStore';
import { deleteSetRemote, updatePinRemote } from './setRepository';
import type { LottoSet } from '@/lib/types';

/**
 * The simple set writes as mutations (#101).
 *
 * Each one updates the store first, because the store is the source of truth on this
 * device and the user sees the result immediately, then reports a failed write and
 * puts the store back the way it was. The tombstone-based sync engine in
 * `useSyncSets` is untouched: it is not CRUD and keeps its own retry path.
 */

function useMutationError() {
  const { t } = useTranslation();
  return (what: 'pin' | 'delete') => {
    showAlert(
      t('common.error'),
      what === 'pin' ? t('sets.pinFailed') : t('sets.deleteFailed'),
    );
  };
}

export function useTogglePin() {
  const setPinned = useSetStore((s) => s.setPinned);
  const reportError = useMutationError();
  // Pins on the same set can overlap when the user taps quickly. Count them and
  // remember the value before the burst, so the last failure restores that value
  // instead of flipping to whatever the other tap left behind (#101).
  const inFlight = useRef<Record<string, number>>({});
  const beforeBurst = useRef<Record<string, boolean>>({});

  return useMutation({
    mutationFn: async ({ id, isPinned }: { id: string; isPinned: boolean }) => {
      const result = await updatePinRemote(id, isPinned);
      // 'offline' and 'no-session' keep the local change: the sync engine owns it
      // from here, so a pin still works without a network (#101).
      if (!result.ok && result.reason === 'failed') throw new Error(result.message);
      return result;
    },
    onMutate: ({ id, isPinned }) => {
      const running = inFlight.current[id] ?? 0;
      if (running === 0) {
        beforeBurst.current[id] =
          useSetStore.getState().sets.find((item) => item.id === id)?.isPinned ?? false;
      }
      inFlight.current[id] = running + 1;
      setPinned(id, isPinned);
    },
    onSuccess: (_result, { id }) => {
      inFlight.current[id] = Math.max(0, (inFlight.current[id] ?? 1) - 1);
    },
    onError: (_error, { id }) => {
      inFlight.current[id] = Math.max(0, (inFlight.current[id] ?? 1) - 1);
      if ((inFlight.current[id] ?? 0) === 0) setPinned(id, beforeBurst.current[id] ?? false);
      reportError('pin');
    },
  });
}

export function useDeleteSet() {
  const removeSet = useSetStore((s) => s.removeSet);
  const mergeSets = useSetStore((s) => s.mergeSets);
  const clearPendingDelete = useSetStore((s) => s.clearPendingDelete);
  const reportError = useMutationError();

  return useMutation({
    mutationFn: async (set: LottoSet) => {
      const result = await deleteSetRemote(set.id);
      if (!result.ok && result.reason === 'failed') throw new Error(result.message);
      return result;
    },
    onMutate: (set: LottoSet) => {
      removeSet(set.id);
    },
    onError: (_error, set) => {
      // Restore the set and drop the tombstone: it was never deleted remotely.
      mergeSets([set]);
      clearPendingDelete(set.id);
      reportError('delete');
    },
  });
}
