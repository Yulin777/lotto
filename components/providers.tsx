import { useEffect, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { focusManager } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { queryClient, asyncStoragePersister, persistMaxAge, persistBuster, shouldPersistQuery } from '@/lib/queryClient';
import { AuthProvider } from '@/features/auth';

// React Native has no window focus events; map app foreground to query focus so
// refetchOnWindowFocus runs when the app comes back to the foreground.
function useNativeFocusManager() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (status) => {
      focusManager.setFocused(status === 'active');
    });
    return () => sub.remove();
  }, []);
}

export function Providers({ children }: { children: ReactNode }) {
  useNativeFocusManager();
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: asyncStoragePersister,
        maxAge: persistMaxAge,
        buster: persistBuster,
        // Account state stays in memory only (#63).
        dehydrateOptions: { shouldDehydrateQuery: (query) => shouldPersistQuery(query.queryKey) },
      }}
    >
      <AuthProvider>{children}</AuthProvider>
    </PersistQueryClientProvider>
  );
}
