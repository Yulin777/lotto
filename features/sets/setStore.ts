import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import type { LottoSet } from '../../lib/types';
import { insertSetRemote } from './setRepository';

interface SetState {
  sets: LottoSet[];
  pendingDeletes: string[];
  addSet: (set: Omit<LottoSet, 'id' | 'createdAt'>) => void;
  removeSet: (id: string) => void;
  togglePin: (id: string) => void;
  setPinned: (id: string, isPinned: boolean) => void;
  addPendingDelete: (id: string) => void;
  clearPendingDelete: (id: string) => void;
  mergeSets: (newSets: LottoSet[]) => void;
  reassignSet: (oldId: string, newId: string, newUserId: string) => void;
}

/**
 * v0 -> v1 (#63): persisted state written before versioning existed. Keep the
 * user's sets, but a corrupt or shape-drifted payload must not rehydrate as
 * trusted state: a set needs a string id and numeric numbers/strong number to
 * survive, and pending deletes must be strings (#365 review).
 */
function isSavedSet(value: unknown): value is LottoSet {
  if (!value || typeof value !== 'object') return false;
  const set = value as Partial<LottoSet>;
  return (
    typeof set.id === 'string' &&
    Array.isArray(set.numbers) &&
    set.numbers.every((n) => typeof n === 'number' && Number.isFinite(n)) &&
    typeof set.strongNumber === 'number' &&
    Number.isFinite(set.strongNumber)
  );
}

export function migrateSetState(persisted: unknown): Partial<SetState> {
  const state = (persisted ?? {}) as Partial<SetState>;
  return {
    sets: Array.isArray(state.sets) ? state.sets.filter(isSavedSet) : [],
    pendingDeletes: Array.isArray(state.pendingDeletes)
      ? state.pendingDeletes.filter((d): d is string => typeof d === 'string')
      : [],
  };
}

export const useSetStore = create<SetState>()(
  persist(
    (set, get) => ({
      sets: [],
      pendingDeletes: [],
      addSet: (newSet) => {
        const lottoSet: LottoSet = {
          ...newSet,
          id: randomUUID(),
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ sets: [...s.sets, lottoSet] }));
        void insertSetRemote(lottoSet).then((result) => {
          // The row now belongs to the signed-in user; a failed write leaves the set local,
          // which the sync engine picks up on the next run (#103).
          if (result.ok) useSetStore.getState().reassignSet(lottoSet.id, lottoSet.id, result.userId);
        });
      },
      removeSet: (id) =>
        set((s) => ({
          sets: s.sets.filter((item) => item.id !== id),
          pendingDeletes: [...s.pendingDeletes, id],
        })),
      setPinned: (id, isPinned) =>
        set((s) => ({
          sets: s.sets.map((item) => (item.id === id ? { ...item, isPinned } : item)),
        })),
      togglePin: (id) =>
        set((s) => ({
          sets: s.sets.map((item) =>
            item.id === id ? { ...item, isPinned: !item.isPinned } : item,
          ),
        })),
      addPendingDelete: (id) =>
        set((s) => ({ pendingDeletes: [...s.pendingDeletes, id] })),
      clearPendingDelete: (id) =>
        set((s) => ({ pendingDeletes: s.pendingDeletes.filter((d) => d !== id) })),
      reassignSet: (oldId, newId, newUserId) =>
        set((s) => ({
          sets: s.sets.map((item) =>
            item.id === oldId ? { ...item, id: newId, userId: newUserId } : item,
          ),
          pendingDeletes: s.pendingDeletes.map((d) => (d === oldId ? newId : d)),
        })),
      mergeSets: (newSets) =>
        set((s) => {
          const existingIds = new Set(s.sets.map((x) => x.id));
          const toAdd = newSets.filter((x) => !existingIds.has(x.id));
          return { sets: [...s.sets, ...toAdd] };
        }),
    }),
    {
      name: 'sets-storage',
      version: 1,
      migrate: (persisted) => migrateSetState(persisted) as SetState,
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
