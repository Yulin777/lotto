import { supabase } from '@/lib/supabase';
import type { LottoSet } from '@/lib/types';

/**
 * The remote half of the sets store (#103).
 *
 * The store owns local state and the tombstone list; everything that talks to
 * Supabase lives here, so a network failure has one place to be reported from
 * instead of a `console.warn` inside a state setter. The functions return a
 * result rather than throwing: a failed write never loses the local change, and
 * the caller decides what to do with the failure.
 */
export type SetWriteResult =
  | { ok: true; userId: string }
  | { ok: false; reason: 'no-session' | 'offline' | 'failed'; message: string };

const NO_SESSION = 'no authenticated user';

function failure(reason: 'no-session' | 'offline' | 'failed', message: string, what: string): SetWriteResult {
  console.warn(`[setRepository] ${what} failed:`, message);
  return { ok: false, reason, message };
}

/** Insert a saved set for the signed-in user (or the set's own user id when there is no session). */
export async function insertSetRemote(lottoSet: LottoSet): Promise<SetWriteResult> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id ?? lottoSet.userId;
    if (!userId) return failure('no-session', NO_SESSION, 'insert');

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
    if (error) return failure('failed', error.message, 'insert');
    return { ok: true, userId };
  } catch (e) {
    return failure('failed', e instanceof Error ? e.message : String(e), 'insert');
  }
}

export async function updatePinRemote(id: string, isPinned: boolean): Promise<SetWriteResult> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    if (!userId) return failure('no-session', NO_SESSION, 'pin update');

    const { error } = await supabase.from('sets').update({ is_pinned: isPinned }).eq('id', id);
    if (error) return failure('failed', error.message, 'pin update');
    return { ok: true, userId };
  } catch (e) {
    // A thrown error is the transport failing, not the database rejecting the
    // write, so the local change stands and the sync engine pushes it later (#101).
    return failure('offline', e instanceof Error ? e.message : String(e), 'pin update');
  }
}

export async function deleteSetRemote(id: string): Promise<SetWriteResult> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    if (!userId) return failure('no-session', NO_SESSION, 'delete');

    const { error } = await supabase.from('sets').delete().eq('id', id);
    if (error) return failure('failed', error.message, 'delete');
    return { ok: true, userId };
  } catch (e) {
    return failure('offline', e instanceof Error ? e.message : String(e), 'delete');
  }
}
