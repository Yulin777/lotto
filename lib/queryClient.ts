import { QueryClient } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 24 * 60 * 60 * 1000, // 24 hours
      retry: 2,
    },
  },
});

export const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'tanstack-query-cache',
});

export const persistMaxAge = 24 * 60 * 60 * 1000; // 24 hours — matches gcTime

/** Bump whenever a persisted query's data shape changes, so stale shapes are dropped on load. */
export const persistBuster = '2026-12-30-do-not-persist-account-state';

/**
 * Query scopes that must not be written to disk (#63).
 *
 * `subscription` and `usage` are account state: a cached Pro status or Expert
 * Pick count would be trusted offline, and Pro must come from the server (#38).
 * Match rows stay persisted: they are the user's own data, they make My Sets
 * usable offline, and they are cleared on sign-out.
 */
export const NOT_PERSISTED_QUERY_SCOPES = ['subscription', 'usage'] as const;

/** Whether a query may be dehydrated into the persisted cache. */
export function shouldPersistQuery(queryKey: readonly unknown[]): boolean {
  const scope = queryKey[0];
  return !(typeof scope === 'string' && (NOT_PERSISTED_QUERY_SCOPES as readonly string[]).includes(scope));
}
