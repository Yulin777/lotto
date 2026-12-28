import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import type { LottoSet } from '../../lib/types';
import { supabase } from '../../lib/supabase';

interface SetState {
  sets: LottoSet[];
  pendingDeletes: string[];
  addSet: (set: Omit<LottoSet, 'id' | 'createdAt'>) => void;
  removeSet: (id: string) => void;
  togglePin: (id: string) => void;
  addPendingDelete: (id: string) => void;
  clearPendingDelete: (id: string) => void;
  mergeSets: (newSets: LottoSet[]) => void;
  reassignSet: (oldId: string, newId: string, newUserId: string) => void;
}

async function insertToSupabase(lottoSet: LottoSet) {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id ?? lottoSet.userId;
    if (!userId) {
      console.warn('[setStore] Supabase insert skipped: no authenticated user');
      return;
    }
    const { error } = await supabase.from('sets').insert({
      id: lottoSet.id,
      user_id: userId,
      numbers: lottoSet.numbers,
      strong_number: lottoSet.strongNumber,
      set_size: lottoSet.setSize,
      is_double_lotto: lottoSet.isDoubleLotto,
      is_pinned: lottoSet.isPinned,
      source: lottoSet.source,
      filter_config: lottoSet.filterConfig,
      created_at: lottoSet.createdAt,
    });
    if (error) console.warn('[setStore] Supabase insert failed:', error.message);
    else useSetStore.getState().reassignSet(lottoSet.id, lottoSet.id, userId);
  } catch (e) {
    console.warn('[setStore] Supabase insert failed:', e);
  }
}

export async function updatePinInSupabase(id: string, isPinned: boolean) {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      console.warn('[setStore] Supabase pin update skipped: no authenticated user');
      return;
    }
    const { error } = await supabase.from('sets').update({ is_pinned: isPinned }).eq('id', id);
    if (error) console.warn('[setStore] Supabase pin update failed:', error.message);
  } catch (e) {
    console.warn('[setStore] Supabase pin update failed:', e);
  }
}

export async function deleteFromSupabase(id: string) {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user?.id) {
      console.warn('[setStore] Supabase delete skipped: no authenticated user');
      return;
    }
    const { error } = await supabase.from('sets').delete().eq('id', id);
    if (error) console.warn('[setStore] Supabase delete failed:', error.message);
  } catch (e) {
    console.warn('[setStore] Supabase delete failed:', e);
  }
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
        insertToSupabase(lottoSet);
      },
      removeSet: (id) =>
        set((s) => ({
          sets: s.sets.filter((item) => item.id !== id),
          pendingDeletes: [...s.pendingDeletes, id],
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
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
