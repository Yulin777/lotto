import { useEffect, useRef, useCallback, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useSetStore } from './setStore';
import { randomUUID } from 'expo-crypto';
import { supabase } from '../../lib/supabase';
import type { Database } from '../../lib/database.types';
import type { LottoSet } from '../../lib/types';

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'idle';

export function useSyncSets() {
  const [status, setStatus] = useState<SyncStatus>('idle');
  const appState = useRef(AppState.currentState);
  const syncingRef = useRef(false);
  const rerunRef = useRef(false);
  const syncedUserIdRef = useRef<string | undefined>(undefined);

  const sync = useCallback(async () => {
    if (syncingRef.current) {
      // Another sync (e.g. after an account switch) was requested mid-run; run again after.
      rerunRef.current = true;
      return;
    }
    syncingRef.current = true;
    setStatus('syncing');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.id) {
        setStatus('offline');
        syncingRef.current = false;
        return;
      }

      const userId = session.user.id;
      syncedUserIdRef.current = userId;
      const isAnonymous = session.user.is_anonymous ?? false;
      const pendingDeletes = useSetStore.getState().pendingDeletes;
      let hadWriteError = false;

      // 1. Push pending deletes
      for (const id of pendingDeletes) {
        const { error } = await supabase.from('sets').delete().eq('id', id);
        if (!error) {
          useSetStore.getState().clearPendingDelete(id);
        } else {
          console.warn('[sync] Delete failed:', error.message);
          hadWriteError = true;
        }
      }

      // 2. Fetch server sets
      const { data: serverRows, error } = await supabase
        .from('sets')
        .select('*')
        .eq('user_id', userId);

      if (error) {
        console.warn('[sync] Fetch failed:', error.message);
        setStatus('offline');
        syncingRef.current = false;
        return;
      }

      const serverSets = (serverRows ?? []).map(mapFromDb);
      const serverIds = new Set(serverSets.map(s => s.id));

      // 3. Push: local sets not on server (re-read fresh state)
      const freshForPush = useSetStore.getState().sets;
      const toInsert = freshForPush.filter(s => !serverIds.has(s.id));
      // A set created under another account (e.g. a temporary anonymous user) already
      // exists in Supabase under its old id, so upserting that id hits an RLS conflict.
      // Re-insert it under a fresh id owned by the current user and update the local copy.
      const reinsertWithNewId = async (s: LottoSet) => {
        const newId = randomUUID();
        const { error: insertError } = await supabase
          .from('sets')
          .insert({ ...mapToDb(s, userId), id: newId });
        if (insertError) {
          console.warn('[sync] Re-insert failed:', insertError.message);
          hadWriteError = true;
          return;
        }
        useSetStore.getState().reassignSet(s.id, newId, userId);
      };

      for (const s of toInsert) {
        const ownedByOtherAccount = !!s.userId && s.userId !== userId;
        // Don't copy a signed-in account's sets into a fresh anonymous session (e.g. after sign-out).
        if (ownedByOtherAccount && isAnonymous) continue;
        if (ownedByOtherAccount) {
          await reinsertWithNewId(s);
          continue;
        }

        const { error: upsertError } = await supabase.from('sets').upsert(mapToDb(s, userId), { onConflict: 'id' });
        if (upsertError) {
          // Local sets are saved with an empty userId, so ownership is unknown: an RLS
          // failure means the id belongs to a previous account.
          if (!s.userId && !isAnonymous && isRlsError(upsertError)) {
            await reinsertWithNewId(s);
            continue;
          }
          console.warn('[sync] Upsert failed:', upsertError.message);
          hadWriteError = true;
        } else if (s.userId !== userId) {
          useSetStore.getState().reassignSet(s.id, s.id, userId);
        }
      }

      // 4. Pull: server sets not in local (exclude pending deletes to avoid resurrecting deleted sets)
      const currentPendingDeletes = new Set(useSetStore.getState().pendingDeletes);
      const freshLocalIds = new Set(useSetStore.getState().sets.map(s => s.id));
      const toPull = serverSets.filter(
        s => !freshLocalIds.has(s.id) && !currentPendingDeletes.has(s.id),
      );
      if (toPull.length > 0) {
        useSetStore.getState().mergeSets(toPull);
      }

      // 5. Sync pin status (last-write-wins: local wins, re-read fresh state)
      const freshForPins = useSetStore.getState().sets;
      for (const local of freshForPins) {
        const server = serverSets.find(s => s.id === local.id);
        if (server && server.isPinned !== local.isPinned) {
          const { error: pinError } = await supabase.from('sets').update({ is_pinned: local.isPinned }).eq('id', local.id);
          if (pinError) {
            console.warn('[sync] Pin update failed:', pinError.message);
            hadWriteError = true;
          }
        }
      }

      setStatus(hadWriteError ? 'offline' : 'synced');
    } catch (e) {
      console.warn('[sync] Error:', e);
      setStatus('offline');
    } finally {
      syncingRef.current = false;
      if (rerunRef.current) {
        rerunRef.current = false;
        void syncRef.current();
      }
    }
  }, []);
  const syncRef = useRef(sync);
  // Latest-ref update in an effect, not during render (#95 purity).
  useEffect(() => {
    syncRef.current = sync;
  }, [sync]);

  // Re-sync when the signed-in user changes (e.g. anonymous -> existing Google account)
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUserId = session?.user?.id;
      const syncedUserId = syncedUserIdRef.current;
      if (nextUserId && syncedUserId && nextUserId !== syncedUserId) sync();
    });
    return () => subscription.unsubscribe();
  }, [sync]);

  useEffect(() => {
    // Sync on mount
    sync();

    // Sync on foreground
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (appState.current?.match(/inactive|background/) && nextState === 'active') {
        sync();
      }
      appState.current = nextState;
    });

    return () => subscription.remove();
  }, [sync]);

  return { status, sync };
}

function isRlsError(error: { code?: string; message?: string }) {
  return error.code === '42501' || /row-level security/i.test(error.message ?? '');
}

type SetRow = Database['public']['Tables']['sets']['Row'];

const SET_SIZES: readonly number[] = [6, 8, 10, 12];

/**
 * The database guarantees these by constraint, but a row that predates a constraint
 * or came from another client should degrade to a usable set instead of a crash, so
 * each field is narrowed rather than asserted (#57).
 */
export function toSetSize(size: number): LottoSet['setSize'] {
  return SET_SIZES.includes(size) ? (size as LottoSet['setSize']) : 6;
}

export function toSetSource(source: string): LottoSet['source'] {
  return source === 'quick_pick' || source === 'smart_pick' ? source : 'manual';
}

export function toFilterConfig(value: unknown): LottoSet['filterConfig'] {
  return value && typeof value === 'object' ? (value as LottoSet['filterConfig']) : null;
}

export function mapFromDb(row: SetRow): LottoSet {
  return {
    id: row.id,
    userId: row.user_id,
    numbers: row.numbers,
    strongNumber: row.strong_number,
    setSize: toSetSize(row.set_size),
    isDoubleLotto: row.is_double_lotto,
    isPinned: row.is_pinned,
    source: toSetSource(row.source),
    filterConfig: toFilterConfig(row.filter_config),
    createdAt: row.created_at,
  };
}

function mapToDb(s: LottoSet, userId: string) {
  return {
    id: s.id,
    user_id: userId,
    numbers: s.numbers,
    strong_number: s.strongNumber,
    set_size: s.setSize,
    is_double_lotto: s.isDoubleLotto,
    is_pinned: s.isPinned,
    source: s.source,
    filter_config: s.filterConfig,
    created_at: s.createdAt,
  };
}
