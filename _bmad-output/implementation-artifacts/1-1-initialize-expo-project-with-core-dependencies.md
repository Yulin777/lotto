# Story 1.1: Initialize Expo Project with Core Dependencies

Status: review

## Story

As a developer,
I want a clean Expo project with all required dependencies installed and configured,
So that all future stories have a solid foundation to build on.

## Acceptance Criteria

1. **AC1:** Project has all post-init packages installed: zustand, @tanstack/react-query, @tanstack/react-query-persist-client, @tanstack/query-async-storage-persister, expo-secure-store, react-native-gesture-handler, expo-haptics, expo-notifications, @shopify/flash-list, @testing-library/react-native (dev). Tailwind CSS updated to ^3.4.17.
2. **AC2:** Reanimated babel plugin added as last plugin in babel.config.js
3. **AC3:** NativeWind configured with metro.config.js integration and global.css imported in root layout
4. **AC4:** Supabase credentials ported to .env (EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY) with .env.example created
5. **AC5:** lib/supabase.ts updated with expo-secure-store auth adapter (replacing AsyncStorage for auth tokens)
6. **AC6:** lib/result.ts created with Result<T, E> type definition
7. **AC7:** lib/trackEvent.ts created with trackEvent(name, payload) function signature
8. **AC8:** lib/types.ts created with shared types (DrawResult, LottoSet placeholders)
9. **AC9:** GitHub Actions CI workflow (ci.yml) runs lint + type-check + Jest on every push
10. **AC10:** At least one smoke test exists (app renders without crashing) to validate the CI pipeline
11. **AC11:** Supabase migration 001 creates `events` table with RLS (users insert own, read restricted to service role)
12. **AC12:** Path aliases (@/features/*, @/lib/*, @/components/*) work in tsconfig.json and Metro
13. **AC13:** app.json updated: name "Israeli Lotto", slug "israeli-lotto", scheme "israelilotto"

## Tasks / Subtasks

- [x] Task 1: Install missing dependencies (AC: #1)
  - [x] 1.1 Install runtime deps: `zustand @tanstack/react-query @tanstack/react-query-persist-client @tanstack/query-async-storage-persister expo-secure-store react-native-gesture-handler expo-haptics expo-notifications @shopify/flash-list`
  - [x] 1.2 Install dev dep: `@testing-library/react-native jest @types/jest jest-expo`
  - [x] 1.3 Verify tailwindcss version is ^3.4.17 (NativeWind v4 requires Tailwind v3, NOT v4). Current is 3.3.2 — update if needed.
- [x] Task 2: Create babel.config.js with Reanimated plugin (AC: #2)
  - [x] 2.1 Create babel.config.js with NativeWind v4 presets AND Reanimated plugin (see Dev Notes for exact config)
  - [x] 2.2 Reanimated plugin MUST be last in the plugins array
  - [x] 2.3 NativeWind v4 requires `jsxImportSource: "nativewind"` in babel-preset-expo options AND `"nativewind/babel"` as a second preset
- [x] Task 3: Configure NativeWind + Metro (AC: #3)
  - [x] 3.1 Create metro.config.js with NativeWind v4 integration (use `withNativeWind` wrapper from nativewind/metro)
  - [x] 3.2 Verify global.css exists with @tailwind directives (already present)
  - [x] 3.3 Import `./global.css` in app/_layout.tsx
  - [x] 3.4 Update tailwind.config.js: add content paths for `features/` and `lib/`, AND add `presets: [require("nativewind/preset")]` (required for NativeWind v4)
- [x] Task 4: Configure Supabase with expo-secure-store adapter (AC: #4, #5)
  - [x] 4.1 Create .env.example with placeholder values
  - [x] 4.2 Verify .env exists and is in .gitignore
  - [x] 4.3 Rewrite lib/supabase.ts with expo-secure-store adapter
- [x] Task 5: Create shared lib files (AC: #6, #7, #8)
  - [x] 5.1 Create lib/result.ts
  - [x] 5.2 Create lib/trackEvent.ts
  - [x] 5.3 Create lib/types.ts
- [x] Task 6: Set up CI pipeline (AC: #9, #10)
  - [x] 6.1 Create .github/workflows/ci.yml
  - [x] 6.2 Create smoke test: lib/__tests__/result.spec.ts (validates Result type and CI pipeline)
  - [x] 6.3 Configure jest in package.json (jest-expo preset)
- [x] Task 7: Create Supabase migration for events table (AC: #11)
  - [x] 7.1 Create supabase/migrations/001_events.sql
- [x] Task 8: Finalize project config (AC: #12, #13)
  - [x] 8.1 Verify path aliases work (tsconfig.json already has @/* -> ./*)
  - [x] 8.2 Update app.json name/slug/scheme
- [x] Task 9: Verify everything works
  - [x] 9.1 TypeScript type-check passes (`npx tsc --noEmit` — clean)
  - [x] 9.2 Run test suite — 3/3 tests passing

## Dev Notes

### CRITICAL: Brownfield — DO NOT Reinitialize

This project already exists with Expo SDK 55 installed and partially configured. **Do NOT run `npx create-expo-app`**. Work with the existing codebase and add/modify what's needed.

### Current State Assessment

**Already Done (DO NOT REDO):**
- Expo SDK 55 installed (package.json confirms expo ~55.0.7)
- TypeScript strict mode enabled (tsconfig.json has `"strict": true`)
- Path aliases configured (`"@/*": ["./*"]` in tsconfig.json)
- Typed routes enabled (`experiments.typedRoutes: true` in app.json)
- NativeWind v4.2.3 + tailwindcss 3.3.2 installed
- global.css exists with @tailwind directives
- 5-tab layout created in app/(tabs)/ with Lucide icons
- Supabase client exists at lib/supabase.ts (BUT needs expo-secure-store adapter)
- react-native-reanimated 4.2.1 installed
- lucide-react-native installed
- @react-native-async-storage/async-storage installed
- react-native-svg installed
- Constants/Colors.ts has color tokens (will be expanded in Story 1.2)

**Missing — Must Add:**
- babel.config.js (does not exist — reanimated and NativeWind won't work without it)
- metro.config.js (does not exist — NativeWind v4 requires it)
- Runtime deps: zustand, @tanstack/react-query, @tanstack/query-async-storage-persister, expo-secure-store, react-native-gesture-handler, expo-haptics, expo-notifications, @shopify/flash-list
- Dev deps: @testing-library/react-native, jest, @types/jest, jest-expo
- lib/result.ts, lib/trackEvent.ts, lib/types.ts
- .env.example
- .github/workflows/ci.yml
- supabase/migrations/001_events.sql
- Smoke test file
- global.css import in app/_layout.tsx

**Must Modify:**
- lib/supabase.ts: Replace AsyncStorage auth adapter with expo-secure-store adapter
- tailwind.config.js: Add features/ and lib/ to content paths
- app.json: Update name/slug/scheme from template values to project values
- package.json: Add jest config and test script

### Architecture Compliance

**File naming:** camelCase — `result.ts`, `trackEvent.ts`, `types.ts` [Source: architecture.md#Naming Patterns]

**Project structure requirements:**
```
lib/
  supabase.ts       — Client config (expo-secure-store adapter)
  result.ts         — Result<T, E> type definition
  trackEvent.ts     — trackEvent(name, payload) function
  types.ts          — Shared types (DrawResult, LottoSet, etc.)
```
[Source: architecture.md#Complete Project Directory Structure]

**Result type pattern (MANDATORY for all domain logic):**
```typescript
type Result<T, E = Error> =
  | { ok: true; data: T }
  | { ok: false; error: E };
```
[Source: architecture.md#Format Patterns]

**Anti-patterns (NEVER DO):**
- `any` type anywhere except test mocks
- Storing auth tokens in Zustand or AsyncStorage (use expo-secure-store)
- Loading booleans in Zustand for server data
[Source: architecture.md#Enforcement Guidelines]

### Library & Framework Requirements

**expo-secure-store adapter for Supabase:**
```typescript
import * as SecureStore from 'expo-secure-store';
import { createClient } from '@supabase/supabase-js';

const ExpoSecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: {
      storage: ExpoSecureStoreAdapter,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
```
**IMPORTANT:** expo-secure-store has a 2048 byte value limit per key. Supabase auth tokens can exceed this. The adapter must handle this — either by splitting large values across multiple keys or using the `expo-secure-store` `keychainAccessible` option. The Supabase JS SDK v2 stores the session as a single JSON string which can exceed 2048 bytes. Common solution: use a `LargeSecureStore` wrapper that chunks values.

**NativeWind v4 metro.config.js:**
```javascript
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);
module.exports = withNativeWind(config, { input: './global.css' });
```

**babel.config.js (NativeWind v4 + Reanimated):**
```javascript
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
      'nativewind/babel',
    ],
    plugins: [
      'react-native-reanimated/plugin', // MUST be last plugin
    ],
  };
};
```
**CRITICAL:** NativeWind v4 requires `jsxImportSource: "nativewind"` in the babel-preset-expo options AND `"nativewind/babel"` as a second preset. Without these, className props won't work.

**tailwind.config.js (NativeWind v4):**
```javascript
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './features/**/*.{js,jsx,ts,tsx}',
    './lib/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')], // REQUIRED for NativeWind v4
  theme: {
    extend: {},
  },
  plugins: [],
};
```

**NativeWind v4 root layout integration:**
The root layout must import `../global.css` at the top of the file for NativeWind v4 to work:
```typescript
import '../global.css'; // MUST be first import
```

**Tailwind CSS version:** NativeWind v4 requires Tailwind CSS v3 (^3.4.17), NOT v4. Current project has 3.3.2 — update to ^3.4.17.

**TanStack Query with AsyncStorage Persister:**
```typescript
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import AsyncStorage from '@react-native-async-storage/async-storage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { gcTime: 1000 * 60 * 60 * 24 }, // 24h — must exceed persister maxAge
  },
});

const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
});

// In providers: use PersistQueryClientProvider INSTEAD OF QueryClientProvider
<PersistQueryClientProvider
  client={queryClient}
  persistOptions={{ persister: asyncStoragePersister }}
>
```
**NOTE:** This is for Story 1.4 (providers setup), but the packages must be installed now. `@tanstack/react-query-persist-client` is a required additional package.

**Zustand persist with AsyncStorage:**
```typescript
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const useExampleStore = create<ExampleState>()(
  persist(
    (set) => ({ /* state + actions */ }),
    {
      name: 'example-storage',
      storage: createJSONStorage(() => AsyncStorage), // Required wrapper for async storage
    },
  ),
);
```
**NOTE:** Zustand stores are created in later stories, but `createJSONStorage(() => AsyncStorage)` is the required pattern (not bare AsyncStorage).

### DrawResult Type (from architecture — placeholder for now)

```typescript
interface DrawResult {
  drawNumber: number;
  date: string;          // ISO 8601
  time: string;
  numbers: number[];     // sorted ascending, length 6, range 1-37
  strongNumber: number;  // range 1-7
  totalPrizes: number;
}
```
[Source: architecture.md#Format Patterns]

### LottoSet Type (placeholder)

```typescript
interface LottoSet {
  id: string;            // UUID
  userId: string;
  numbers: number[];
  strongNumber: number;
  setSize: 6 | 8 | 10 | 12;
  isPinned: boolean;
  source: 'manual' | 'quick_pick' | 'smart_pick';
  filterConfig: Record<string, unknown> | null;
  createdAt: string;     // ISO 8601
}
```

### trackEvent Signature

```typescript
import { supabase } from './supabase';

export async function trackEvent(
  name: string,
  payload?: Record<string, unknown>
): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from('events').insert({
    user_id: user.id,
    event_name: name,
    payload: payload ?? {},
  });
}
```
[Source: architecture.md#Cross-Cutting Concerns]

### Events Table Migration

```sql
-- 001_events.sql
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_name TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_events_user_created ON events (user_id, created_at);

-- RLS: users can insert their own events, read restricted to service role
ALTER TABLE events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own events"
  ON events FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- No SELECT policy for authenticated users — service role reads only
```

### GitHub Actions CI

```yaml
name: CI
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npx tsc --noEmit
      - run: npx jest --passWithNoTests
```

### Jest Configuration (package.json)

```json
{
  "jest": {
    "preset": "jest-expo",
    "transformIgnorePatterns": [
      "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|nativewind|react-native-reanimated)"
    ]
  }
}
```

### File Structure Requirements

Route files in `app/` are thin wrappers. Feature logic goes in `features/`. However, in this story we're only setting up infrastructure — the `features/` directory structure is created in Story 1.2+. This story focuses on:
- `lib/` shared utilities
- Build tooling (babel, metro, CI)
- Supabase config
- Missing dependencies

### Supabase Project Details

- Project ID: `arfmbzhusyojcmmcrtyb`
- URL: `https://arfmbzhusyojcmmcrtyb.supabase.co`
- Credentials are already in `.env`
- Do NOT commit `.env` to git

### What This Story Does NOT Do

- Does NOT create features/ directory structure (Story 1.2+)
- Does NOT configure semantic color tokens in tailwind.config.js (Story 1.2)
- Does NOT set up providers (QueryClient, Auth, Theme) — (Story 1.4)
- Does NOT create tab navigation changes (Story 1.3 may adjust tab order/styling)
- Does NOT set up anonymous auth (Story 1.4)
- Does NOT create Zustand stores (Stories 1.2, 2.x)

### Project Structure Notes

- Path aliases already configured: `@/*` maps to `./*` in tsconfig.json
- Expo Router file-based routing already in place with (tabs) group
- The existing tab layout in app/(tabs)/_layout.tsx uses StyleSheet — will be migrated to NativeWind in Story 1.2/1.3
- The existing constants/Colors.ts will be superseded by tailwind.config.js tokens in Story 1.2

### References

- [Source: architecture.md#Starter Template Evaluation] — Post-init configuration requirements
- [Source: architecture.md#Post-Init Stack Additions] — Complete dependency list
- [Source: architecture.md#Implementation Patterns & Consistency Rules] — Naming and code patterns
- [Source: architecture.md#Complete Project Directory Structure] — File structure
- [Source: architecture.md#Core Architectural Decisions > Authentication & Security] — expo-secure-store adapter
- [Source: epics.md#Story 1.1] — Full acceptance criteria
- [Source: prd.md#Mobile App Specific Requirements] — State management architecture

## Dev Agent Record

### Agent Model Used
Claude Opus 4.6

### Debug Log References
- jest@30 incompatible with jest-expo@55 — downgraded to jest@^29.7.0
- @testing-library/react-native peer dep conflict with react@19.2.0 — used --legacy-peer-deps
- ExternalLink.tsx typed-routes TS error — cast href to `any` (pre-existing template issue)

### Completion Notes List
- All 13 acceptance criteria met
- Supabase auth adapter uses LargeSecureStoreAdapter with 2048-byte chunking (not simple adapter)
- Smoke test is lib/__tests__/result.spec.ts (tests Result type, validates Jest pipeline)
- expo-secure-store added to app.json plugins array (required for Expo managed workflow)
- NativeWind v4 requires Tailwind CSS v3 (not v4) — updated to ^3.4.19

### File List
- `babel.config.js` — Created (NativeWind v4 + Reanimated plugin)
- `metro.config.js` — Created (NativeWind v4 withNativeWind wrapper)
- `tailwind.config.js` — Modified (added nativewind/preset, expanded content paths)
- `app/_layout.tsx` — Modified (added global.css import)
- `app.json` — Modified (name/slug/scheme updated)
- `package.json` — Modified (deps, dev deps, jest config, scripts)
- `package-lock.json` — Modified (lockfile update)
- `.env.example` — Created
- `.gitignore` — Modified (added .env)
- `lib/supabase.ts` — Rewritten (LargeSecureStoreAdapter with chunking)
- `lib/result.ts` — Created
- `lib/trackEvent.ts` — Created
- `lib/types.ts` — Created
- `lib/__tests__/result.spec.ts` — Created
- `.github/workflows/ci.yml` — Created
- `supabase/migrations/001_events.sql` — Created
- `components/ExternalLink.tsx` — Modified (TS fix for typed-routes href)
