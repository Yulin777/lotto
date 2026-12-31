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
export const persistBuster = '2026-12-30-expert-pick-full-history';
