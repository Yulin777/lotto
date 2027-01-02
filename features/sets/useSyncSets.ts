import { useEffect, useRef, useCallback, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useSetStore } from './setStore';
import { randomUUID } from 'expo-crypto';
import { supabase } from '../../lib/supabase';
import { telemetry } from '../../lib/telemetry';
import type { LottoSet } from '../../lib/types';
import { mapFromDb } from './setRowMappers';
import {
  deleteSetRemote,
  fetchSetsRemote,
  insertSetRemote,
  updatePinRemote,
  upsertSetRemote,
} from './setRepository';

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
        // The repository reports the failure; the tombstone stays until it succeeds.
        const result = await deleteSetRemote(id, userId);
        if (result.ok) {
          useSetStore.getState().clearPendingDelete(id);
        } else {
          hadWriteError = true;
        }
      }

      // 2. Fetch server sets
      const fetched = await fetchSetsRemote(userId);
      if (!fetched.ok) {
        setStatus('offline');
        syncingRef.current = false;
        return;
      }

      const serverSets = fetched.rows.map(mapFromDb);
      const serverIds = new Set(serverSets.map(s => s.id));

      // 3. Push: local sets not on server (re-read fresh state)
      const freshForPush = useSetStore.getState().sets;
      const toInsert = freshForPush.filter(s => !serverIds.has(s.id));
      // A set created under another account (e.g. a temporary anonymous user) already
      // exists in Supabase under its old id, so upserting that id hits an RLS conflict.
      // Re-insert it under a fresh id owned by the current user and update the local copy.
      const reinsertWithNewId = async (s: LottoSet) => {
        const newId = randomUUID();
        const result = await insertSetRemote({ ...s, id: newId }, userId);
        if (!result.ok) {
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

        const upsert = await upsertSetRemote(s, userId);
        if (!upsert.ok) {
          // Local sets are saved with an empty userId, so ownership is unknown: an RLS
          // failure means the id belongs to a previous account.
          if (!s.userId && !isAnonymous && isRlsError(upsert)) {
            await reinsertWithNewId(s);
            continue;
          }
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
          const pin = await updatePinRemote(local.id, local.isPinned, userId);
          if (!pin.ok) {
            hadWriteError = true;
          }
        }
      }

      setStatus(hadWriteError ? 'offline' : 'synced');
    } catch (e) {
      // Anything that escaped a step: the sync stops and the user sees the offline
      // status, so without this nobody learns why (#320).
      console.warn('[sync] Error:', e);
      telemetry.captureError(e, { tags: { feature: 'sets-sync', step: 'sync' } });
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

