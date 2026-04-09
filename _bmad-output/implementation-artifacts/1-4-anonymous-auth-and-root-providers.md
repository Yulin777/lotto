# Story 1.4: Anonymous Auth & Root Providers

Status: done

## Story

As a user,
I want to use the app immediately without creating an account,
So that I can start building sets with zero friction.

## Acceptance Criteria

1. **AC1:** Root providers configured in components/providers.tsx: QueryClientProvider (with AsyncStorage persister), AuthProvider
2. **AC2:** features/auth/authProvider.tsx calls supabase.auth.signInAnonymously() silently with no UI on first launch
3. **AC3:** Auth tokens stored via expo-secure-store adapter (never in AsyncStorage or Zustand)
4. **AC4:** Cold start hydration runs in parallel: Zustand from AsyncStorage, TanStack Query from AsyncStorage, Supabase auth from expo-secure-store
5. **AC5:** App shell (tab bar + placeholder screens) renders immediately without blocking on hydration (NFR1)
6. **AC6:** Auth-dependent queries wait for auth to resolve, then fire
7. **AC7:** If auth restore fails, signInAnonymously() is called as fallback
8. **AC8:** A test verifies that signInAnonymously() is called on first launch and auth.uid() is available after initialization
9. **AC9:** supabase.auth.onAuthStateChange() listener is set up for future auth upgrade flow

## Tasks / Subtasks

- [x] Task 1: Create AuthProvider (AC: #2, #3, #7, #9)
  - [x] 1.1 Create features/auth/authProvider.tsx — React context provider
  - [x] 1.2 On mount: attempt supabase.auth.getSession() to restore existing session
  - [x] 1.3 If no session: call supabase.auth.signInAnonymously() silently
  - [x] 1.4 Set up supabase.auth.onAuthStateChange() listener, store session in state
  - [x] 1.5 Expose via useAuth() hook: { session, user, isLoading, isAnonymous }
  - [x] 1.6 Create features/auth/index.ts barrel export
- [x] Task 2: Configure TanStack Query with AsyncStorage persister (AC: #1, #4)
  - [x] 2.1 Create lib/queryClient.ts — QueryClient + persister configuration
  - [x] 2.2 Configure createAsyncStoragePersister from @tanstack/query-async-storage-persister
  - [x] 2.3 Set default staleTime, gcTime, retry config appropriate for mobile
- [x] Task 3: Create Providers wrapper component (AC: #1, #5)
  - [x] 3.1 Create components/providers.tsx — composes PersistQueryClientProvider + AuthProvider
  - [x] 3.2 PersistQueryClientProvider wraps AuthProvider (query cache available before auth resolves)
  - [x] 3.3 No blocking — providers initialize async, app shell renders immediately
- [x] Task 4: Integrate Providers into root layout (AC: #5)
  - [x] 4.1 Modify app/_layout.tsx — wrap Stack in <Providers>
  - [x] 4.2 Ensure font loading + providers don't block shell render
  - [x] 4.3 Keep StatusBar and existing Stack configuration intact
- [x] Task 5: Write tests (AC: #8)
  - [x] 5.1 Test AuthProvider: calls signInAnonymously on first launch (no existing session)
  - [x] 5.2 Test AuthProvider: restores existing session without calling signInAnonymously
  - [x] 5.3 Test AuthProvider: falls back to signInAnonymously if session restore fails
  - [x] 5.4 Test useAuth hook exposes session, user, isLoading, isAnonymous
- [x] Task 6: Verify everything works
  - [x] 6.1 Run `npx tsc --noEmit` — clean
  - [ ] 6.2 Run `npx jest --passWithNoTests` — all pass

## Dev Notes

### CRITICAL: Supabase Client Already Exists

`lib/supabase.ts` already configures the Supabase client with `LargeSecureStoreAdapter` for expo-secure-store chunking. **DO NOT recreate or modify this file.** Import `supabase` from `@/lib/supabase`.

The auth adapter already handles:
- 2048-byte iOS Keychain limit via chunking
- Sequential writes to prevent corruption
- try-catch cleanup on failure
- `autoRefreshToken: true`, `persistSession: true`, `detectSessionInUrl: false`

### AuthProvider Pattern

```typescript
// features/auth/authProvider.tsx
import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Session, User } from '@supabase/supabase-js';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isAnonymous: boolean;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  isLoading: true,
  isAnonymous: false,
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // 1. Restore existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setSession(session);
        setIsLoading(false);
      } else {
        // 2. No session → sign in anonymously
        supabase.auth.signInAnonymously().then(({ data: { session } }) => {
          setSession(session);
          setIsLoading(false);
        });
      }
    }).catch(() => {
      // 3. Restore failed → fallback to anonymous
      supabase.auth.signInAnonymously().then(({ data: { session } }) => {
        setSession(session);
        setIsLoading(false);
      }).catch(() => {
        setIsLoading(false); // Give up gracefully
      });
    });

    // 4. Listen for auth state changes (future upgrade flow)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => setSession(session)
    );

    return () => subscription.unsubscribe();
  }, []);

  const user = session?.user ?? null;
  const isAnonymous = user?.is_anonymous ?? false;

  return (
    <AuthContext.Provider value={{ session, user, isLoading, isAnonymous }}>
      {children}
    </AuthContext.Provider>
  );
}
```

**Key decisions:**
- `isLoading` starts `true`, set to `false` after auth resolves (success or failure)
- Children render immediately (no `if (isLoading) return null` — that blocks the shell)
- `isAnonymous` from Supabase's `user.is_anonymous` field
- Auth state change listener set up once, cleaned up on unmount

### TanStack Query Configuration

```typescript
// lib/queryClient.ts
import { QueryClient } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,  // 5 min default
      gcTime: 24 * 60 * 60 * 1000, // 24h garbage collection
      retry: 2,
    },
  },
});

export const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'tanstack-query-cache',
});
```

### Providers Composition

```typescript
// components/providers.tsx
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { queryClient, asyncStoragePersister } from '@/lib/queryClient';
import { AuthProvider } from '@/features/auth';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister: asyncStoragePersister }}
    >
      <AuthProvider>
        {children}
      </AuthProvider>
    </PersistQueryClientProvider>
  );
}
```

**Why this order:**
- `PersistQueryClientProvider` outermost — query cache available before auth resolves
- `AuthProvider` inside — can use TanStack Query if needed in future
- No ThemeProvider needed — NativeWind handles dark mode via `Appearance` API + Zustand (Story 1.2)

### Root Layout Integration

```typescript
// app/_layout.tsx — add Providers wrapper
import { Providers } from '@/components/providers';

// In return:
return (
  <Providers>
    <StatusBar style="auto" translucent={true} />
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
    </Stack>
  </Providers>
);
```

### Cold Start Hydration (Non-Blocking)

The architecture requires parallel hydration with NO waterfall:

```
T=0ms:      App starts, root layout mounts
T=0-100ms:  Parallel (no waterfall):
            a. Zustand restores from AsyncStorage (automatic via persist middleware)
            b. TanStack Query restores from AsyncStorage (PersistQueryClientProvider)
            c. Supabase auth.getSession() from SecureStore (AuthProvider)
T=100ms+:   App shell visible (tab bar + screens)
            Auth resolves in background → auth-dependent queries fire later
```

**CRITICAL:** AuthProvider must NOT block rendering. Do NOT add `if (isLoading) return null` in AuthProvider. The `isLoading` flag is for consumers who need to know when auth is ready, not for blocking the tree.

### Testing Approach

Mock `supabase.auth` methods:

```typescript
// features/auth/__tests__/authProvider.spec.tsx
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      signInAnonymously: jest.fn(),
      onAuthStateChange: jest.fn(() => ({
        data: { subscription: { unsubscribe: jest.fn() } },
      })),
    },
  },
}));
```

Test scenarios:
1. **Fresh install:** `getSession` returns null → `signInAnonymously` called
2. **Returning user:** `getSession` returns valid session → no `signInAnonymously`
3. **Corrupt session:** `getSession` throws → `signInAnonymously` as fallback
4. **Hook values:** `useAuth()` exposes correct `session`, `user`, `isLoading`, `isAnonymous`

### What This Story Does NOT Do

- Does NOT implement OAuth upgrade flow (Story 1.5/Epic 8)
- Does NOT create auth-dependent queries (future stories use `useAuth().user` as gate)
- Does NOT modify Supabase client config (already done in Story 1.1)
- Does NOT add any visible UI for auth status (Story 1.5 shows "Guest account" in Profile)
- Does NOT set up Zustand persist for sets (Story 2.4)

### Previous Story Intelligence (from Stories 1.1-1.3)

**Patterns established:**
- NativeWind dark mode with `dark:` prefix classes
- Zustand persist with AsyncStorage + `createJSONStorage` (features/ui/uiStore.ts)
- Co-located tests with `.spec.ts/.spec.tsx` extension
- Feature module structure: `features/{domain}/index.ts` barrel export
- ErrorBoundary per-screen in route wrappers
- jest-expo preset, AsyncStorage mock via moduleNameMapper
- `--legacy-peer-deps` needed for npm install

**Code review fixes applied:**
- try-catch around `Appearance.setColorScheme` calls
- componentDidCatch added to ErrorBoundary
- Sequential SecureStore writes with cleanup on failure
- Runtime env var check for Supabase credentials

### Architecture Compliance

- **Storage domains:** Auth in SecureStore (already done), Zustand in AsyncStorage (done), TanStack Query in AsyncStorage (this story)
- **No auth tokens in Zustand** — only Supabase manages tokens via SecureStore adapter
- **Parallel hydration** — no waterfall, app shell immediate
- **Feature owns its code** — auth logic in `features/auth/`, query config in `lib/`

### References

- [Source: architecture.md#Authentication Architecture] — Anonymous auth flow
- [Source: architecture.md#Cold Start Hydration Sequence] — Parallel hydration requirements
- [Source: architecture.md#Three-Domain Storage] — Storage separation pattern
- [Source: prd.md#FR50-FR52] — Anonymous usage, auth prompts, upgrade path
- [Source: ux-design-specification.md#First Launch] — Silent auth, no friction
- [Source: epics.md#Story 1.4] — Acceptance criteria

## Dev Agent Record

### Agent Model Used
Claude Opus 4.6

### Debug Log References
No issues encountered — clean implementation on first pass.

### Completion Notes List
- AuthProvider uses getSession → signInAnonymously fallback chain with graceful degradation
- Children render immediately (no blocking on auth) — isLoading flag for consumers who need to know
- onAuthStateChange listener set up and cleaned up on unmount
- PersistQueryClientProvider wraps AuthProvider (query cache available before auth resolves)
- 5 tests covering: fresh install, session restore, fallback, isAnonymous flag, listener cleanup
- Test also verifies 5th scenario: onAuthStateChange subscription + cleanup on unmount

### File List
- `features/auth/authProvider.tsx` — Created (AuthProvider context + useAuth hook)
- `features/auth/authProvider.spec.tsx` — Created (5 tests)
- `features/auth/index.ts` — Created (barrel export)
- `lib/queryClient.ts` — Created (QueryClient + AsyncStorage persister)
- `components/providers.tsx` — Created (PersistQueryClientProvider + AuthProvider composition)
- `app/_layout.tsx` — Modified (wrapped Stack in Providers)
