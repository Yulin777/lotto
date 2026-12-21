import { useEffect, useRef, useCallback, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useSetStore } from './setStore';
import { supabase } from '../../lib/supabase';
import type { LottoSet } from '../../lib/types';

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'idle';

export function useSyncSets() {
  const [status, setStatus] = useState<SyncStatus>('idle');
  const appState = useRef(AppState.currentState);
  const syncingRef = useRef(false);

  const sync = useCallback(async () => {
    if (syncingRef.current) return;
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
      for (const s of toInsert) {
        const { error: upsertError } = await supabase.from('sets').upsert(mapToDb(s, userId), { onConflict: 'id' });
        if (upsertError) {
          console.warn('[sync] Upsert failed:', upsertError.message);
          hadWriteError = true;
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
    }
  }, []);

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

function mapFromDb(row: any): LottoSet {
  return {
    id: row.id,
    userId: row.user_id,
    numbers: row.numbers,
    strongNumber: row.strong_number,
    setSize: row.set_size,
    isDoubleLotto: row.is_double_lotto,
    isPinned: row.is_pinned,
    source: row.source,
    filterConfig: row.filter_config,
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
