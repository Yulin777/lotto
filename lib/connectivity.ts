import { useSyncExternalStore } from 'react';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';

/**
 * react-query's connectivity signal, wired to the device's real network state (#254).
 *
 * Without this, `onlineManager` only knows what the web's `navigator.onLine` says, so on
 * native it never learns the device went offline: the reconnect refetch never fires and
 * every screen that wants to say "you are offline" has to guess. `subscribeToConnectivity`
 * is called once at the app root.
 *
 * `isInternetReachable` is `null` until the first probe finishes. Unknown is not offline:
 * treating it as offline would flip every query to paused on a cold start and hold back
 * the very fetch that would answer the question.
 */
export function isOnlineFrom(state: NetInfoState): boolean {
  if (!state.isConnected) return false;
  return state.isInternetReachable !== false;
}

/**
 * Point `onlineManager` at NetInfo. Returns the unsubscribe function.
 *
 * `onlineManager.setEventListener` returns nothing, so the NetInfo subscription is
 * captured here to give callers a cleanup they can actually call.
 */
export function subscribeToConnectivity(): () => void {
  let remove: (() => void) | undefined;
  onlineManager.setEventListener((setOnline) => {
    remove = NetInfo.addEventListener((state) => setOnline(isOnlineFrom(state)));
    return () => remove?.();
  });
  return () => remove?.();
}

/**
 * Current connectivity for rendering. Server snapshot is `true`: a first render that
 * guessed "offline" would flash the offline wording on every mount.
 */
// Module scope on purpose: useSyncExternalStore resubscribes whenever this identity changes,
// and an inline arrow would make that every render.
const subscribe = (listener: () => void) => onlineManager.subscribe(listener);

export function useIsOnline(): boolean {
  return useSyncExternalStore(subscribe, () => onlineManager.isOnline(), () => true);
}
