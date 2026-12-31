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
  const togglePin = useSetStore((s) => s.togglePin);
  const reportError = useMutationError();

  return useMutation({
    mutationFn: async ({ id, isPinned }: { id: string; isPinned: boolean }) => {
      const result = await updatePinRemote(id, isPinned);
      if (!result.ok && result.reason === 'failed') throw new Error(result.message);
      return result;
    },
    onMutate: ({ id }) => {
      togglePin(id);
    },
    onError: (_error, { id }) => {
      // Put the pin back; the local state never diverges from what the user sees.
      togglePin(id);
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
