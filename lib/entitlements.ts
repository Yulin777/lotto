import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { useSetStore } from '@/features/sets/setStore';
import type { TimeRange } from '@/features/analytics/types';

const FREE_SET_LIMIT = 10;
const FREE_SMART_PICKS_PER_WEEK = 3;
const FREE_TIME_RANGES: TimeRange[] = ['last_6_months', 'last_30_days'];
const ALL_TIME_RANGES: TimeRange[] = ['all_time', 'last_year', 'last_6_months', 'last_30_days'];

export interface Entitlements {
  isPro: boolean;
  canSaveSet: boolean;
  canSmartPick: boolean;
  smartPicksRemaining: number;
  smartPicksUsed: number;
  setCount: number;
  setLimit: number;
  allowedTimeRanges: TimeRange[];
  gateReason: string | null;
}

/** Get current ISO week start (Monday) as YYYY-MM-DD */
function getWeekStart(): string {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(now.getFullYear(), now.getMonth(), diff);
  return monday.toISOString().split('T')[0];
}

/** Pure computation of entitlements from resolved data. Exported for testing. */
export function computeEntitlements(
  isPro: boolean,
  smartPicksUsed: number,
  setCount: number,
): Entitlements {
  if (isPro) {
    return {
      isPro: true,
      canSaveSet: true,
      canSmartPick: true,
      smartPicksRemaining: Infinity,
      smartPicksUsed,
      setCount,
      setLimit: Infinity,
      allowedTimeRanges: ALL_TIME_RANGES,
      gateReason: null,
    };
  }

  const canSaveSet = setCount < FREE_SET_LIMIT;
  const canSmartPick = smartPicksUsed < FREE_SMART_PICKS_PER_WEEK;
  const smartPicksRemaining = Math.max(0, FREE_SMART_PICKS_PER_WEEK - smartPicksUsed);

  let gateReason: string | null = null;
  if (!canSaveSet) {
    gateReason = `${setCount}/${FREE_SET_LIMIT} sets saved — Upgrade for unlimited`;
  } else if (!canSmartPick) {
    gateReason = `${smartPicksUsed}/${FREE_SMART_PICKS_PER_WEEK} Expert Picks used this week`;
  }

  return {
    isPro,
    canSaveSet,
    canSmartPick,
    smartPicksRemaining,
    smartPicksUsed,
    setCount,
    setLimit: FREE_SET_LIMIT,
    allowedTimeRanges: FREE_TIME_RANGES,
    gateReason,
  };
}

function useSubscriptionStatus() {
  return useQuery<{ isPro: boolean }>({
    queryKey: ['subscription', 'status'],
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.id) return { isPro: false };

      const { data, error } = await supabase
        .from('subscriptions')
        .select('status, expires_at')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (error || !data) return { isPro: false };

      if (data.status === 'active' || data.status === 'trial') {
        if (data.expires_at && new Date(data.expires_at) < new Date()) {
          return { isPro: false };
        }
        return { isPro: true };
      }
      return { isPro: false };
    },
    staleTime: 1000 * 60 * 5,
  });
}

function useSmartPickUsage() {
  const weekStart = getWeekStart();
  return useQuery<{ used: number }>({
    queryKey: ['usage', 'smartPicks', weekStart],
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.id) return { used: 0 };

      const { data, error } = await supabase
        .from('usage_limits')
        .select('smart_picks_used')
        .eq('user_id', session.user.id)
        .eq('week_start', weekStart)
        .single();

      if (error || !data) return { used: 0 };
      return { used: data.smart_picks_used };
    },
    staleTime: 1000 * 60,
  });
}

/** Record a smart pick usage for the current user and week. */
export async function recordSmartPickUsage(): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user?.id) return;

  const weekStart = getWeekStart();
  const userId = session.user.id;

  await supabase.rpc('increment_smart_picks', {
    p_user_id: userId,
    p_week_start: weekStart,
  });
}

/** Hook returning a function that records usage and invalidates the cache. */
export function useRecordSmartPick() {
  const queryClient = useQueryClient();
  return async () => {
    await recordSmartPickUsage();
    await queryClient.invalidateQueries({ queryKey: ['usage', 'smartPicks'] });
  };
}

/**
 * The DEV Pro override stays on, but tests can switch it off to exercise Pro gating:
 * set EXPO_PUBLIC_DISABLE_DEV_PRO=1 at build time, or on web open ?devPro=0
 * (remembered in localStorage; ?devPro=1 turns it back on).
 */
export function isDevProOverrideDisabled(): boolean {
  if (process.env.EXPO_PUBLIC_DISABLE_DEV_PRO === '1') return true;
  if (typeof window !== 'undefined' && window.location) {
    try {
      const param = new URLSearchParams(window.location.search).get('devPro');
      if (param === '0') window.localStorage?.setItem('lotto-dev-pro-disabled', '1');
      if (param === '1') window.localStorage?.removeItem('lotto-dev-pro-disabled');
      return window.localStorage?.getItem('lotto-dev-pro-disabled') === '1';
    } catch {
      return false;
    }
  }
  return false;
}

/** Hook that resolves entitlements for the current user. */
export function useEntitlements(): Entitlements {
  const { data: subData } = useSubscriptionStatus();
  const { data: usageData } = useSmartPickUsage();
  const setCount = useSetStore((s) => s.sets.length);

  // Pro comes from the server's subscription row, never from anything persisted
  // on the device: a local flag could be edited to grant it (#38).
  //
  // The dev override is for development builds only. It used to be on in every
  // build, which meant a release build granted Pro to everyone and never read
  // the server row at all; a device could also set it. `__DEV__` is false in a
  // release bundle, so a shipped app always answers from the subscription.
  const devProOverride = __DEV__ && !isDevProOverrideDisabled();
  const isPro = devProOverride || (subData?.isPro ?? false);

  return computeEntitlements(
    isPro,
    usageData?.used ?? 0,
    setCount,
  );
}

export { FREE_SET_LIMIT, FREE_SMART_PICKS_PER_WEEK, FREE_TIME_RANGES, ALL_TIME_RANGES };
