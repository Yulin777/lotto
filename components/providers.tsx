import { useEffect, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { focusManager } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { queryClient, asyncStoragePersister, persistMaxAge, persistBuster, shouldPersistQuery } from '@/lib/queryClient';
import { subscribeToConnectivity } from '@/lib/connectivity';
import { AuthProvider } from '@/features/auth';
import { CaptchaGate } from '@/features/auth/captchaGate';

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

// NetInfo is the connectivity signal react-query refetches on (#254). Without it the
// reconnect refetch never fires on native, where there is no navigator.onLine.
function useConnectivity() {
  useEffect(() => subscribeToConnectivity(), []);
}

export function Providers({ children }: { children: ReactNode }) {
  useNativeFocusManager();
  useConnectivity();
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: asyncStoragePersister,
        maxAge: persistMaxAge,
        buster: persistBuster,
        dehydrateOptions: {
          // Account state stays in memory only (#63), and the full draw history
          // (~2,500 rows) is only used by Expert Pick and refetches cheaply, so
          // neither is written to AsyncStorage (#65).
          shouldDehydrateQuery: (query) =>
            query.state.status === 'success' &&
            shouldPersistQuery(query.queryKey) &&
            !(query.queryKey[0] === 'draws' && query.queryKey[1] === 'full-history'),
        },
      }}
    >
      <AuthProvider>
        {children}
        {/* Answers the sign-in captcha request when EXPO_PUBLIC_TURNSTILE_SITE_KEY is set (#49). */}
        <CaptchaGate />
      </AuthProvider>
    </PersistQueryClientProvider>
  );
}
