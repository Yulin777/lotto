import { supabase } from '@/lib/supabase';
import { telemetry } from '@/lib/telemetry';
import type { LottoSet } from '@/lib/types';
import type { SetRow } from './setRowMappers';

/**
 * The remote half of the sets store (#103, #317).
 *
 * The store owns local state and the tombstone list; everything that talks to
 * Supabase lives here, so a network failure has one place to be reported from
 * instead of a `console.warn` inside a state setter. The functions return a
 * result rather than throwing: a failed write never loses the local change, and
 * the caller decides what to do with the failure.
 *
 * The sync engine used to write the table directly anyway (#317), which is how a
 * table ends up with two error behaviours. Every write goes through here now;
 * batching and the order of a sync stay in the hook, because that is sync policy
 * rather than persistence.
 *
 * Each function takes an optional `userId` for callers that already resolved the
 * session (the sync engine does, once per run), so a sync does not ask for the
 * session again for every set it pushes.
 */
/** The step a failure belongs to, as a union so a typo cannot become a new Sentry group. */
export type SetStep = 'insert' | 'upsert' | 'fetch' | 'pin update' | 'delete';

/** What a write or a read reports when it did not happen. */
export type SetFailure = {
  ok: false;
  reason: 'no-session' | 'offline' | 'failed';
  message: string;
  code?: string;
};

export type SetWriteResult = { ok: true; userId: string } | SetFailure;

/** A read reports its rows instead of an owner, and fails the same way a write does. */
export type SetFetchResult = { ok: true; userId: string; rows: SetRow[] } | SetFailure;

const NO_SESSION = 'no authenticated user';

function failure(
  reason: SetFailure['reason'],
  message: string,
  step: SetStep,
  code?: string,
): SetFailure {
  // The sync runs unattended, so this is the failure nobody sees (#320). The console
  // line stays for a developer watching a dev build; telemetry is what survives it.
  console.warn(`[setRepository] ${step} failed:`, message);
  // Being signed out is a state, not a failure: the sync returns on that path before it
  // writes anything, so capturing it would put an error-level event with a stack behind
  // every signed-out device (#320 review).
  if (reason !== 'no-session') {
    telemetry.captureError(new Error(`${step} failed: ${message}`), {
      tags: { feature: 'sets-sync', step, reason, ...(code ? { code } : {}) },
      // An RLS rejection is the designed recovery, not a fault: the sync re-inserts the
      // set under a fresh id, and a device that ever held another account hits it once
      // per set. A warning keeps the signal without reading as a sync failure.
      // Offline is the same shape: the sync runs on mount and on every foreground, the
      // person already sees the offline status, and the write is retried on the next
      // run. At error level a phone in a tunnel files one event per foreground (and
      // one per queued set once writes start failing), which buries the failures
      // that are not the network (#339 review).
      level: code === '42501' || reason === 'offline' ? 'warning' : 'error',
    });
  }
  return { ok: false, reason, message, ...(code ? { code } : {}) };
}

/** The row shape every write uses. Exported so the sync engine cannot build a second one. */
export function mapToDb(s: LottoSet, userId: string) {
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

async function resolveUserId(fallback?: string): Promise<string | undefined> {
  if (fallback) return fallback;
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user?.id;
}

/** Insert a saved set for the signed-in user (or the set's own user id when there is no session). */
export async function insertSetRemote(lottoSet: LottoSet, userIdOverride?: string): Promise<SetWriteResult> {
  try {
    const userId = await resolveUserId(userIdOverride) ?? lottoSet.userId;
    if (!userId) return failure('no-session', NO_SESSION, 'insert');

    const { error } = await supabase.from('sets').insert(mapToDb(lottoSet, userId));
    if (error) return failure('failed', error.message, 'insert', error.code);
    return { ok: true, userId };
  } catch (e) {
    // A thrown error is the transport failing, not the database rejecting the write,
    // so it is the same 'offline' case the other three report (#317 review).
    return failure('offline', e instanceof Error ? e.message : String(e), 'insert');
  }
}

/**
 * Upsert a saved set. The sync engine's push path: a set that already exists under
 * this id is updated, and one that does not is created.
 */
export async function upsertSetRemote(lottoSet: LottoSet, userIdOverride?: string): Promise<SetWriteResult> {
  try {
    const userId = await resolveUserId(userIdOverride) ?? lottoSet.userId;
    if (!userId) return failure('no-session', NO_SESSION, 'upsert');

    const { error } = await supabase.from('sets').upsert(mapToDb(lottoSet, userId), { onConflict: 'id' });
    if (error) return failure('failed', error.message, 'upsert', error.code);
    return { ok: true, userId };
  } catch (e) {
    return failure('offline', e instanceof Error ? e.message : String(e), 'upsert');
  }
}

/**
 * Every set the signed-in user owns. The sync engine's pull side: one read, so the
 * table is spoken to from this file only (#317).
 */
export async function fetchSetsRemote(userIdOverride?: string): Promise<SetFetchResult> {
  try {
    const userId = await resolveUserId(userIdOverride);
    if (!userId) return failure('no-session', NO_SESSION, 'fetch');

    const { data, error } = await supabase.from('sets').select('*').eq('user_id', userId);
    if (error) return failure('failed', error.message, 'fetch', error.code);
    // The client is typed (createClient<Database>), so the select already returns SetRow[].
    return { ok: true, userId, rows: data ?? [] };
  } catch (e) {
    return failure('offline', e instanceof Error ? e.message : String(e), 'fetch');
  }
}

export async function updatePinRemote(id: string, isPinned: boolean, userIdOverride?: string): Promise<SetWriteResult> {
  try {
    const userId = await resolveUserId(userIdOverride);
    if (!userId) return failure('no-session', NO_SESSION, 'pin update');

    const { error } = await supabase.from('sets').update({ is_pinned: isPinned }).eq('id', id);
    if (error) return failure('failed', error.message, 'pin update', error.code);
    return { ok: true, userId };
  } catch (e) {
    // A thrown error is the transport failing, not the database rejecting the
    // write, so the local change stands and the sync engine pushes it later (#101).
    return failure('offline', e instanceof Error ? e.message : String(e), 'pin update');
  }
}

export async function deleteSetRemote(id: string, userIdOverride?: string): Promise<SetWriteResult> {
  try {
    const userId = await resolveUserId(userIdOverride);
    if (!userId) return failure('no-session', NO_SESSION, 'delete');

    const { error } = await supabase.from('sets').delete().eq('id', id);
    if (error) return failure('failed', error.message, 'delete', error.code);
    return { ok: true, userId };
  } catch (e) {
    return failure('offline', e instanceof Error ? e.message : String(e), 'delete');
  }
}
