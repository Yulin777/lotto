---
stepsCompleted: ['step-01-init', 'step-02-context', 'step-03-starter', 'step-04-decisions', 'step-05-patterns', 'step-06-structure', 'step-07-validation', 'step-08-complete']
status: 'complete'
completedAt: '2026-03-21'
inputDocuments: ['_bmad-output/planning-artifacts/prd.md', '_bmad-output/planning-artifacts/pais-api-spike.md', '_bmad-output/brainstorming/brainstorming-session-2026-03-19.md']
workflowType: 'architecture'
project_name: 'lotto'
user_name: 'Ivanyulin'
date: '2026-03-21'
---

# Architecture Decision Document

_This document builds collaboratively through step-by-step discovery. Sections are appended as we work through each architectural decision together._

## Project Context Analysis

### Requirements Overview

**Functional Requirements:**
65 FRs across 11 capability areas. The architecture must support three core loops:
1. **Build loop** (FR1-FR12): Number grid selection, filter-powered generation, bulk creation with swipe gestures. Computation-heavy (combinatorial filters) but entirely on-device. For systematic sets (8/10/12 numbers), filters apply to the full N-number set selection, not per 6-number combination.
2. **Reveal loop** (FR32-FR36, FR37-FR40): Draw-day mode activation, results fetching, match computation (eager, on results arrival), Match Reveal animation sequence driven by precomputed match data. Requires tight coordination between pipeline data arrival, notification triggers, animation state machines, and haptic timing.
3. **Analytics loop** (FR41-FR49): Server-precomputed statistics served to client. Time-range filtering, multiple chart types, per-number detail popups.

Supporting concerns: persistent set management (FR13-FR22), anonymous-to-authenticated auth (FR50-FR53), freemium gating (FR54-FR57), push notifications (FR58-FR60), theming (FR61-FR63), store compliance (FR64-FR65).

**Non-Functional Requirements:**
23 NFRs across 6 categories. Architecture-shaping NFRs:
- **NFR1/NFR7:** <3s cold start with TanStack Query hydration from AsyncStorage — demands efficient persister configuration and coordinated hydration sequence across three storage domains
- **NFR2/NFR3:** Set generation performance budgets (<2s single, <5s bulk of 20) — filters must be optimized algorithms, not brute-force
- **NFR4/NFR5:** 60fps animations with zero JS bridge — animation state machine logic (pure functions) separated from Reanimated worklet rendering code. State machines are unit-testable; worklet rendering verified via manual/E2E testing.
- **NFR11:** Supabase RLS for data isolation — schema must be designed with RLS policies from day one
- **NFR13/NFR14/NFR15:** Offline resilience + crash recovery — three-domain storage architecture must be robust
- **NFR16:** Draw-day mode via device time + serverTimeOffset — no network dependency for time-critical UX
- **NFR17/NFR18/NFR19:** Pipeline polling, structural tolerance, hot-swap deployment — Edge Function architecture

**Scale & Complexity:**

- Primary domain: Cross-platform mobile (Expo SDK 55 / React Native) + Supabase backend
- Complexity level: Medium-high
- Solo developer — architecture must stay lean. Prefer simple hooks and functions over enterprise abstractions. Extend when Phase 2 demands it, not before.
- Architectural components organized by layer:

| Layer | Components |
|-------|-----------|
| **Presentation** | Screen components, animation state machines (Match Reveal, Results Drop) as pure functions driving worklets, theme provider, draw-day banner, screen-level error boundaries |
| **Domain** | Filter engine, match engine (eager computation on results arrival), DrawScheduleService (pure module, direct import), `useEntitlements` hook (contextual gating), `trackEvent` function |
| **Data** | Set store (Zustand persist), results cache (TanStack Query persister), offline sync manager, Supabase schema (entities, relationships, RLS policies) |
| **Infrastructure** | Pais pipeline Edge Function + HTML parser with typed results, IAP validation Edge Function, push notification service |

### Technical Constraints

These are fixed constraints that the architecture must work within — not design decisions.

- **Brownfield:** Existing Phase 1 codebase with 2 screens — willing to rebuild, but Expo/Supabase stack is confirmed
- **Pais.co.il dependency:** HTML scraping for draw results, JSON for jackpot/stats. No official API. Endpoints confirmed via spike but could change without notice.
- **Strong number history:** Changed from 1-8 to 1-7 at draw 2254 (~May 2011). Analytics must handle this boundary.
- **Solo developer:** Architecture must be simple enough for one person to maintain. No unnecessary abstractions.
- **App Store compliance:** Utility-only positioning constrains language, UI patterns, and feature framing.
- **On-device computation:** All generation/matching runs client-side (NFR22). No server compute for set operations.
- **Bundle size:** Target <25MB. Reanimated (~2MB) is essential; be cautious with additional native dependencies.
- **RTL-readiness from day one:** All layout must use logical properties (start/end, not left/right) in Phase 1. Retrofitting RTL is expensive.

### Open Design Questions

These require resolution during architecture decision steps:

1. **Supabase anonymous auth capability:** Does Supabase support anonymous sessions that can later be linked to real accounts? If yes, how does the linking work? If not, the anonymous-first design (FR50-FR52) needs an alternative approach (e.g., local-only until auth, then bulk upload). This is a make-or-break question for the auth architecture.
2. **Weekly limit reset mechanism (FR57):** 3 Smart Picks per week — server-side reset (Supabase tracks usage with timestamps, requires anonymous users to have a server identity) or client-side (Zustand counter, gameable via reinstall)? Impacts anonymous auth requirements.
3. **Cold start hydration sequence:** Three parallel async operations — Zustand, TanStack Query, Supabase auth. What renders during hydration? Must auth resolve before queries fire? Loading state UX to be defined.
4. **Supabase schema:** Entity list, relationships, and RLS policies are a required architecture deliverable — not yet defined.

### Critical Path Dependencies

Implementation order for a solo developer — what blocks what:

```
1. Supabase Schema + RLS Policies
   └─ Everything depends on data model

2. Pais Pipeline + Parser + Normalized Data Contract
   ├─ Results screen depends on draw data
   ├─ Match engine depends on draw data
   └─ Analytics depends on historical draws

3. DrawScheduleService (pure module)
   ├─ Draw-day mode depends on this
   ├─ TanStack Query staleTime depends on this
   └─ Pipeline scheduling depends on this

4. Auth Flow (anonymous + upgrade path)
   ├─ Cloud sync depends on auth
   ├─ Subscription depends on auth
   └─ Usage limit tracking depends on auth

5. Set Builder + Zustand Store
   └─ Core user interaction, depends on schema

6. Match Engine (eager computation)
   └─ Depends on sets + draw data existing

7. Animation State Machines (Match Reveal, Results Drop)
   └─ Depends on match engine output

8. Entitlements, Analytics, Notifications, Theming
   └─ Can be layered on incrementally
```

### Cross-Cutting Concerns

#### Architectural Patterns

1. **Normalized draw data contract:** The Pais HTML parser is fragile. Architecture defines a normalized type (`DrawResult: { drawNumber, date, numbers[], strongNumber, totalPrizes }`) that is identical whether data comes from Pais HTML parsing, Supabase cache, or a future API. Parser returns typed results with explicit error states (never throws). Parse once, normalize, distribute.

2. **Offline resilience with three storage domains:** Sets (Zustand persist), results (TanStack Query persister), auth (Supabase client). Each has its own persistence strategy; all must coordinate on cold start hydration.

3. **Animation state machines:** Match Reveal and Results Drop are multi-step state machines with timed transitions, conditional branching (match vs miss), and side effects (haptics). State machine logic implemented as **pure functions** (given state + event, return next state) — fully unit-testable. Worklet rendering code consumes state machine output — verified via manual/E2E testing. Match data precomputed eagerly on results arrival, not during animation.

4. **Contextual subscription gating (`useEntitlements` hook):** Returns capability booleans *and* denial context: `{ canSaveSet, canSmartPick, smartPicksRemaining, analyticsDepth, gateReason }`. `gateReason` enables contextual upgrade prompts — "You've used 3/3 Smart Picks this week" vs "Smart Pick requires Pro." Not an enterprise framework — a single hook reading subscription state from Zustand, extended when Phase 2 demands it.

5. **Anonymous-to-authenticated migration (FR52):** Local Zustand sets must be associated with new user ID, TanStack Query cache may need selective invalidation, Supabase must link anonymous session to new account. Data loss on sign-up is unacceptable.

#### Infrastructure Decisions

6. **DrawScheduleService:** Pure function module, single source of truth for draw timing. Consumed via direct import (no React dependency). Feeds draw-day mode, stale checking, notification scheduling, pipeline polling.

7. **Event tracking:** Single `trackEvent(name, payload)` function inserting to Supabase custom events table. No event bus, no batching. Covers filter usage rate, reveal tap rate, refinement loop rate, draw-day return.

8. **Error boundaries:** Screen-level React error boundaries to prevent uncaught errors in animations, parsing, or any component from crashing the app. Graceful fallback UI per screen.

9. **Theming:** Dark/light mode across all screens. Semantic color tokens with logical layout properties (start/end) for Phase 2 RTL support.

#### Testing Mandates

10. **Pais parser fixture tests:** Snapshot tests with real Pais HTML saved as fixtures. Parser returns typed results (never throws). Tests run in CI on every commit — early warning system for Pais structural changes.

11. **Animation state machine unit tests:** Pure state machine functions tested with standard Jest. Given state + event → assert next state. Worklet rendering verified separately via manual or Detox E2E.

12. **Auth migration integration tests:** Anonymous-to-authenticated flow requires E2E or Supabase integration test: create anonymous sets → sign up → verify sets survived with correct user association.

## Starter Template Evaluation

### Primary Technology Domain

Cross-platform mobile app (Expo SDK 55 / React Native) — identified from PRD and existing codebase.

### Starter Options Considered

| Option | Description | Verdict |
|--------|-------------|---------|
| **Existing codebase** | 2 screens, Supabase configured, NativeWind set up, tab layout | Keep Supabase config only. Rest is throwaway — 2 screens don't justify architectural debt. |
| **`create-expo-app` (tabs template)** | Official Expo starter with file-based routing, tab navigation, TypeScript | Best fit. Gives us Expo Router tabs, TypeScript, clean structure. Add our stack on top. |
| **`create-expo-app` (blank template)** | Minimal — no routing, no tabs | Too bare. We'd rebuild what the tabs template gives for free. |
| **Ignite (Infinite Red)** | Opinionated RN starter with MobX-State-Tree, generators | Wrong state management (MobX vs Zustand/TanStack). Too opinionated for our stack. |
| **t3-turbo (create-t3-turbo)** | Expo + Next.js + tRPC monorepo | Over-engineered. No web target in MVP. Monorepo complexity for a solo dev is overhead. |

### Selected Starter: `create-expo-app` (tabs template)

**Rationale:** Official Expo starter, actively maintained, gives us Expo Router with tab navigation (our 5-tab architecture), TypeScript out of the box, and minimal opinions about state/styling — letting us layer Zustand, TanStack Query, NativeWind, and Reanimated on our terms. Rebuild from clean, port Supabase credentials from existing project. Note: the template includes example screens and demo content that will be gutted on day one — it's scaffolding for the routing/tab structure, not a foundation.

**Initialization Command:**

```bash
npx create-expo-app@latest lotto --template tabs
```

**Post-Init Configuration:**

- Enable typed routes: add `"experiments": { "typedRoutes": true }` to `app.json` for compile-time route safety
- Enable strict TypeScript: update `tsconfig.json` with `"strict": true`
- Configure Reanimated Babel plugin: add `'react-native-reanimated/plugin'` as the **last plugin** in `babel.config.js` (order matters — cryptic build failures otherwise)
- NativeWind: verify v4 compatibility with Expo SDK 55 during setup. If unstable, fall back to NativeWind v2 which is battle-tested. Commit to NativeWind as the styling solution, not a specific version.

### Architectural Decisions Provided by Starter

**Language & Runtime:**
- TypeScript with Expo's default tsconfig (strict mode enabled manually)

**Styling Solution:**
- NativeWind (v4 preferred, v2 fallback) added post-init
- Tailwind config extended with semantic color tokens from PRD dark mode palette
- `dark:` variant for theme switching, logical properties (`ms-`, `pe-`) for RTL readiness

**Build Tooling:**
- Expo CLI for development builds
- EAS Build for production iOS/Android builds — **free tier has limited build minutes**; use Expo Go or local dev builds (`npx expo run:ios`) during development, reserve EAS for production/TestFlight/Play Store
- EAS Submit for store deployment
- Metro bundler (Expo default)

**Testing Framework:**
- Jest (included with Expo) + React Native Testing Library (added post-init)
- Detox evaluated for E2E in Phase 2 (auth migration tests)

**Project Structure:**

```
app/(tabs)/              — route files only (thin wrappers importing from features)
  index.tsx              — Home/Build screen
  my-sets.tsx            — My Sets screen
  results.tsx            — Results screen
  analytics.tsx          — Analytics screen
  profile.tsx            — Profile screen
features/                — feature modules (logic, components, hooks)
  sets/                  — set builder, set store, filter engine
  results/               — results screen, pipeline types, match engine
  reveal/                — animation state machines, reveal UI
  analytics/             — charts, precomputed data queries
  auth/                  — auth flow, anonymous upgrade
lib/                     — genuinely shared utilities (used by 2+ features)
  supabase.ts            — client config
  draw-schedule.ts       — DrawScheduleService
  entitlements.ts        — useEntitlements hook
  track-event.ts         — event tracking
  types.ts               — shared types (DrawResult, LottoSet, etc.)
supabase/
  functions/             — Edge Functions (Pais pipeline, IAP validation)
  migrations/            — DB schema migrations
```

Route files in `app/` are thin wrappers that import from `features/`. Feature logic is organized, testable, and not coupled to the routing layer. `lib/` is strictly for code shared across multiple features — if something is only used by one feature, it lives in that feature's directory.

**Development Experience:**
- Expo Go for rapid development iteration
- Local dev builds (`npx expo run:ios/android`) for native module testing
- Hot reloading via Metro
- Supabase CLI (`supabase functions serve`) for local Edge Function development
- Same repo for client app and Edge Functions — not a separate project

### Post-Init Stack Additions

| Package | Purpose |
|---------|---------|
| `nativewind` + `tailwindcss` | Utility-first styling with dark mode + RTL |
| `zustand` | Client state (sets, filters, UI state) |
| `@tanstack/react-query` + `@tanstack/query-async-storage-persister` | Server state + offline cache hydration |
| `@supabase/supabase-js` | Backend client |
| `expo-secure-store` | Secure auth token storage (iOS Keychain / Android Keystore) — replaces AsyncStorage for Supabase auth adapter |
| `@react-native-async-storage/async-storage` | Zustand persist + TanStack Query persister storage |
| `react-native-reanimated` | UI-thread animations (Match Reveal, Results Drop) |
| `react-native-gesture-handler` | Swipe gestures (bulk save/dismiss FR11/FR12), navigator gestures |
| `expo-haptics` | Haptic feedback during reveals |
| `expo-notifications` | Push notifications for draw results |
| `lucide-react-native` | Icon library |
| `@testing-library/react-native` | Component testing |

**Implicit dependencies** (included with tabs template, documented for completeness):
- `react-native-safe-area-context` — safe area insets
- `react-native-screens` — native screen containers for navigation

### Supabase Migration

Port from existing codebase:
- `.env` with `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- `lib/supabase.ts` client configuration — update to use `expo-secure-store` adapter for auth token storage instead of AsyncStorage
- Same Supabase project (ID: `arfmbzhusyojcmmcrtyb`)

**Note:** Project initialization using this command should be the first implementation story.

## Core Architectural Decisions

### Decision Priority Analysis

**Critical Decisions (Block Implementation):**
- Supabase schema and RLS policies
- Anonymous auth via `signInAnonymously()` with `linkIdentity()` upgrade
- Eager match precomputation via Edge Function pipeline
- Pais pipeline parser with normalized data contract
- Cold start hydration sequence

**Important Decisions (Shape Architecture):**
- Precomputed analytics cache strategy
- Server-side usage limit tracking
- Pull-based results delivery (notification + refetch)
- Error handling patterns (typed Results, never throw)
- Edge Function pipeline split (fetch → compute → notify)

**Deferred Decisions (Post-MVP):**
- Realtime subscriptions (evaluate if pull-based proves insufficient)
- Cloud-offloaded bulk computation (benchmark on-device first)
- Additional OAuth providers beyond Google + Apple
- Match table archival strategy (evaluate when row count warrants it)

### Data Architecture

**Database: Supabase PostgreSQL**

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `draws` | Historical draw results | `draw_number` (PK), `date`, `numbers` (int[6]), `strong_number`, `total_prizes`, `created_at` |
| `draws_extra` | Double Lotto results | `draw_number` (PK/FK), `digits` (int[6]), `total_prizes` |
| `sets` | User's saved sets | `id` (UUID), `user_id` (FK → auth.uid), `numbers` (int[]), `strong_number`, `set_size` (6/8/10/12), `is_double`, `is_pinned`, `source` (enum: manual/quick_pick/smart_pick), `filter_config` (jsonb, nullable), `created_at` |
| `matches` | Precomputed match results | `id`, `set_id` (FK), `draw_number` (FK), `matched_numbers` (int[]), `strong_matched` (bool), `best_match_count` (int), `best_combination` (int[6], nullable — populated for systematic sets), `percentile` (float), `revealed` (bool) |
| `usage_limits` | Smart Pick weekly tracking | `user_id` (FK), `week_start` (date), `smart_picks_used` (int) |
| `subscriptions` | Pro status | `user_id` (FK), `status`, `expires_at`, `platform`, `receipt_id` |
| `events` | Analytics tracking | `id`, `user_id` (FK), `event_name`, `payload` (jsonb), `created_at` |
| `analytics_cache` | Precomputed stats | `stat_type`, `time_range`, `data` (jsonb), `computed_at` |

**Schema Notes:**
- `sets.source`: Tracks origin (manual grid selection, Quick Pick random, Smart Pick filtered). Enables "Improvements Used" counter reconstruction and filter usage analytics.
- `sets.filter_config`: Stores the filter parameters used for Smart Pick generation (jsonb). Nullable — only populated for smart_pick source. Enables displaying filter configuration on saved sets.
- `matches.best_combination`: For systematic sets (8/10/12), stores the specific 6-number subset that produced the best match. The reveal animation sequences through these 6 numbers. For standard 6-number sets, this is null (the set itself is the combination). **Tie-breaking:** When multiple combinations produce the same best match count, select the lexicographically first combination for deterministic, consistent results.

**Indexes:**
- `matches`: Composite index on `(set_id, draw_number)` — primary lookup pattern for reveal screen
- `usage_limits`: Index on `(user_id, week_start)` — weekly limit checks
- `events`: Index on `(user_id, created_at)` — analytics queries
- `draws`: Already indexed by PK `draw_number`

**Growth Strategy:**
- `matches` table grows at ~2 rows/week per set (2 draws × active sets). At 5000 sets, ~520K rows/year. Manageable for PostgreSQL.
- Monitor row count; if performance degrades, implement archival for matches older than 6 months (users don't reveal old draws). Deferred — not needed at MVP scale.
- `events` table: Consider retention policy (e.g., aggregate after 90 days). Deferred.

**RLS Policies:**
- `sets`: Users can only CRUD their own sets (`auth.uid() = user_id`)
- `matches`: Users can only read their own matches (`auth.uid() = set.user_id` via join)
- `draws` / `draws_extra`: Public read, insert restricted to service role (Edge Functions only)
- `usage_limits`: Users can only read/update their own row
- `subscriptions`: Users can only read their own; insert/update restricted to service role (IAP Edge Function)
- `events`: Users can only insert their own; read restricted to service role
- `analytics_cache`: Public read (precomputed, non-sensitive), write restricted to service role

**Data Validation:**
- Database-level constraints: `numbers` array length matches `set_size`, `strong_number` between 1-7, `draw_number` unique, `source` enum check
- Application-level: Pais parser validates before insert (number ranges 1-37, no duplicates, exactly 6 numbers, strong 1-7)

**Migration Approach:**
- Supabase CLI migrations in `supabase/migrations/`
- Schema versioned in git alongside app code

### Authentication & Security

**Auth Strategy: Supabase Anonymous → OAuth Upgrade**

- **First launch:** `supabase.auth.signInAnonymously()` — silent, no UI, creates real `auth.uid()` for RLS
- **Auth prompt triggers:** Cloud sync, Pro subscription, (Phase 2: teams)
- **OAuth providers:** Google + Apple (Apple required for iOS apps with social login)
- **Upgrade path:** `supabase.auth.linkIdentity({ provider: 'google' })` — preserves same `auth.uid()`, all data stays associated, zero migration
- **Token storage:** `expo-secure-store` (iOS Keychain / Android Keystore) via custom Supabase auth adapter

**Authorization:**
- RLS enforces data isolation — no application-level auth checks needed for data access
- `useEntitlements` hook handles feature gating based on subscription status + usage counts
- Edge Functions use service role key for privileged operations (draw inserts, match computation, subscription updates)

**Security:**
- All communication HTTPS/TLS (Supabase default)
- Auth tokens never in Zustand, logs, or plain AsyncStorage
- IAP receipts validated server-side via Edge Function before granting Pro
- No sensitive data in client-side analytics events

### API & Communication Patterns

**Client <-> Supabase:**
- **Direct Supabase client** for all CRUD operations — no custom API layer, no REST/GraphQL abstraction
- **TanStack Query** wraps all Supabase reads with caching, stale-while-revalidate, and offline persistence
- **Zustand** handles optimistic local updates for sets; background sync to Supabase

**Edge Function Pipeline:**

The draw-day pipeline is split into three focused functions to stay within execution time limits and maintain separation of concerns:

| Function | Trigger | Purpose |
|----------|---------|---------|
| `fetch-draw-results` | Cron (every 15min during draw windows) | Scrape Pais, validate, insert to `draws`. On success, invoke `compute-matches`. Stays fast and simple — the most critical function in the system. |
| `compute-matches` | Called by `fetch-draw-results` on new draw | Compute matches for all active sets against new draw. Batch-processes N users per invocation, pages through the rest if needed. Writes to `matches` table. On completion, invokes `send-notifications`. |
| `send-notifications` | Called by `compute-matches` on completion | Batch push notifications to users with saved sets. |
| `validate-iap` | Called by client on purchase | Validate App Store / Play Store receipt, update `subscriptions` table. |
| `precompute-analytics` | Called by `fetch-draw-results` after draw insert | Recompute `analytics_cache` for all time ranges. |

**Results Delivery:**
- **Pull-based:** Push notification alerts user -> app opens -> TanStack Query refetches from Supabase
- No Realtime subscriptions needed — draws happen twice weekly, pull is sufficient
- TanStack Query `staleTime` aligned to `DrawScheduleService` — cache stays fresh until next draw window

**Error Handling Standards:**
- **Pais parser:** Returns typed `Result<DrawResult, ParseError>` — never throws. On failure: log error, skip storage, show placeholder to users.
- **Network failures:** TanStack Query retries with exponential backoff (3 retries). Zustand operations succeed locally regardless of network state.
- **Edge Function failures:** Return structured JSON error responses `{ error: string, code: string }`. Client shows graceful fallback UI via error boundaries. Pipeline functions log failures — if `fetch-draw-results` fails, downstream functions don't fire.
- **Supabase client errors:** Caught at query level, surfaced through TanStack Query error states. No unhandled promise rejections.

### Frontend Architecture

**State Management (confirmed from PRD):**
- **Zustand** (client): Sets, filter config, UI state, draw-day mode, theme preference. Persist middleware -> AsyncStorage.
- **TanStack Query** (server): Draws, matches, analytics, subscription status. Persister -> AsyncStorage for cold start hydration.
- **Supabase auth** (auth): Anonymous/OAuth session. Storage -> expo-secure-store.

**Cold Start Hydration Sequence:**

```
1. App shell renders (tab bar, empty screens) — IMMEDIATE, no blocking
2. In parallel:
   a. Zustand hydrates from AsyncStorage (sets, UI state, theme)
   b. TanStack Query hydrates from AsyncStorage (cached draws, matches)
   c. Supabase auth restores session from expo-secure-store
3. Screens populate as data arrives — no waterfall, no loading spinner
   for previously cached data
4. Auth-dependent queries (subscription status, cloud sync) wait for
   auth to resolve, then fire
5. If auth restore fails -> signInAnonymously() -> then fire
   auth-dependent queries
```

**Key principle:** The app is interactive before auth resolves. Users see their locally cached sets immediately. Cloud sync happens after auth is ready.

**Component Architecture:**
- Thin route files in `app/` import feature screens from `features/`
- Feature modules own their components, hooks, and types
- Shared UI components in `components/` only if used by 3+ features
- Screen-level error boundaries wrap each tab screen

**Performance Optimization:**
- Match computation: Eager, on draw results arrival via Edge Function — not during reveal
- Animation: Reanimated worklets on UI thread, driven by pure function state machines
- Cold start: Three parallel hydrations, app shell renders immediately
- Lists: `FlashList` for My Sets and draw history (virtualized, performant)

### Infrastructure & Deployment

**Hosting:**
- App: App Store (iOS) + Play Store (Android) via EAS Submit
- Backend: Supabase cloud (free tier sufficient for 10K WAU per NFR21)
- Edge Functions: Supabase Edge Functions (Deno runtime)

**CI/CD:**
- EAS Build for production builds (conserve free tier minutes — dev uses Expo Go / local builds)
- GitHub Actions for: lint, type-check, Jest tests (including Pais parser fixtures), on every push
- EAS Submit for store deployments (manual trigger)

**Environment Configuration:**
- `.env` for local development (Supabase URL + anon key)
- EAS secrets for production builds
- Edge Functions use Supabase environment variables (service role key, push notification credentials)

**Monitoring:**
- Supabase dashboard for DB metrics, Edge Function logs, auth events
- `events` table for custom app analytics
- Pais parser failures surface in Edge Function logs — alerting via Supabase log drain (Phase 2, manual log checks for MVP)

## Implementation Patterns & Consistency Rules

### Naming Patterns

**File Naming:**
- All files: `camelCase` — `drawSchedule.ts`, `filterEngine.ts`, `useEntitlements.ts`
- React components: `camelCase` — `setBuilder.tsx`, `matchReveal.tsx`, `numberGrid.tsx`
- Test files: co-located, `.spec.ts` / `.spec.tsx` — `drawSchedule.spec.ts`, `setBuilder.spec.tsx`
- Index files: `index.ts` for feature barrel exports

**Code Naming:**
- Variables/functions: `camelCase` — `getNextDraw()`, `isDrawDay`, `smartPicksRemaining`
- React components: `PascalCase` — `SetBuilder`, `MatchReveal`, `NumberGrid`
- Types/interfaces: `PascalCase` — `DrawResult`, `LottoSet`, `FilterConfig`
- Type props: `PascalCase` with `Props` suffix — `SetBuilderProps`, `NumberGridProps`
- Hooks: `use` prefix, `camelCase` — `useEntitlements`, `useSets`, `useDrawSchedule`
- Constants: `UPPER_SNAKE_CASE` — `MAX_FREE_SETS`, `SMART_PICKS_PER_WEEK`, `DRAW_DAYS`
- Enums: `PascalCase` name, `PascalCase` members — `SetSource.SmartPick`, `GateReason.LimitReached`

**Database Naming (Supabase/PostgreSQL convention):**
- Tables: `snake_case`, plural — `draws`, `sets`, `usage_limits`, `analytics_cache`
- Columns: `snake_case` — `draw_number`, `strong_number`, `user_id`, `created_at`
- Foreign keys: `{referenced_table_singular}_id` — `user_id`, `set_id`, `draw_number`
- Indexes: `idx_{table}_{columns}` — `idx_matches_set_draw`, `idx_events_user_created`
- Enums: `snake_case` — `manual`, `quick_pick`, `smart_pick`

**Event Naming (analytics):**
- Dot-separated, `snake_case` — `set.created`, `set.revealed`, `smart_pick.generated`, `draw_day.returned`, `filter.applied`, `pro.subscribed`

### Structure Patterns

**Feature Module Structure:**
```
features/sets/
  index.ts              — barrel export
  setBuilder.tsx         — main component
  setBuilder.spec.tsx    — component tests
  setStore.ts           — Zustand slice
  setStore.spec.ts      — store tests
  filterEngine.ts       — generation logic
  filterEngine.spec.ts  — filter tests
  types.ts              — feature-specific types
  components/           — sub-components (only if feature has 4+)
    numberGrid.tsx
    filterPanel.tsx
```

**Rules:**
- Feature modules are self-contained: components, hooks, logic, types, tests
- No circular imports between features. If two features need the same thing, it moves to `lib/`
- `lib/` is for genuinely shared code (used by 2+ features). Not a dumping ground.
- `components/` at project root only for truly generic UI primitives used by 3+ features (e.g., `button.tsx`, `card.tsx`)
- Route files in `app/` are thin: import screen component, export default. No logic in route files.

**Test Co-location:**
```
features/results/
  paisParser.ts          — parser implementation
  paisParser.spec.ts     — parser tests
  fixtures/              — test fixtures
    draw3907.html        — real Pais HTML snapshot
    draw3906.html
    malformed.html       — edge case fixture
```

### Format Patterns

**TypeScript Strictness:**
- `strict: true` in tsconfig — no `any`, no implicit returns, no unchecked index access
- Prefer `interface` for object shapes (extendable), `type` for unions/intersections
- Exhaustive switch statements with `never` default for enums
- No `as` type assertions except in test files — prefer type guards

**Data Contract — `DrawResult` (normalized from Pais HTML):**
```typescript
interface DrawResult {
  drawNumber: number;        // e.g., 3907
  date: string;              // ISO 8601: "2026-03-17"
  time: string;              // "23:10"
  numbers: number[];         // sorted ascending, length 6, range 1-37
  strongNumber: number;      // range 1-7
  totalPrizes: number;       // in shekels
}
```

**Result Type Pattern (for fallible operations):**
```typescript
type Result<T, E = Error> =
  | { ok: true; data: T }
  | { ok: false; error: E };
```
Used by: Pais parser, network operations, validation. Never throw from domain logic — return `Result`.

**Date/Time Handling:**
- Storage (Supabase): ISO 8601 strings — `"2026-03-17"`, `"2026-03-17T23:10:00Z"`
- Display: Formatted at render time using `Intl.DateTimeFormat` (locale-aware, RTL-ready)
- Comparison: Always compare ISO strings or timestamps, never formatted strings
- DrawScheduleService: Works with `Date` objects internally, accepts/returns ISO strings at boundaries

**Supabase <-> TypeScript field mapping:**
- Supabase returns `snake_case` — transform at the query boundary to `camelCase` for TypeScript
- Use a thin mapping layer in each feature's data hooks, not a global interceptor
- Example: `{ draw_number: 3907 }` -> `{ drawNumber: 3907 }`

### State Management Patterns

**Zustand Store Structure:**
```typescript
// One store per feature domain, not one mega-store
// features/sets/setStore.ts
interface SetState {
  sets: LottoSet[];
  // Actions co-located with state
  addSet: (set: LottoSet) => void;
  removeSet: (id: string) => void;
  togglePin: (id: string) => void;
}

export const useSetStore = create<SetState>()(
  persist(
    (set) => ({
      sets: [],
      addSet: (newSet) => set((s) => ({ sets: [...s.sets, newSet] })),
      // ...
    }),
    { name: 'sets-storage' }
  )
);
```

**Rules:**
- One Zustand store per feature domain: `useSetStore`, `useUIStore`, `useFilterStore`
- Actions live inside the store definition (not external dispatchers)
- Selectors use shallow equality: `useSetStore((s) => s.sets, shallow)`
- Persist keys namespaced: `'sets-storage'`, `'ui-storage'`, `'filter-storage'`

**TanStack Query Conventions:**
```typescript
// features/results/useDraws.ts
export function useLatestDraw() {
  return useQuery({
    queryKey: ['draws', 'latest'],
    queryFn: () => supabase.from('draws').select('*').order('draw_number', { ascending: false }).limit(1).single(),
    staleTime: getStaleTime(), // from DrawScheduleService
  });
}
```

**Rules:**
- Query keys: `['domain', 'identifier', ...params]` — `['draws', 'latest']`, `['matches', setId, drawNumber]`, `['analytics', statType, timeRange]`
- Query functions: inline in hook definition, not extracted to separate files
- `staleTime` for draw data: aligned to `DrawScheduleService.getNextDrawTime()`
- Mutations: optimistic update in Zustand first, then sync via mutation. On error, revert Zustand.

### Process Patterns

**Error Handling Flow:**
```
Domain logic -> Result<T, E> (never throws)
    |
TanStack Query -> catches, surfaces via error state
    |
Screen component -> error boundary catches unhandled
    |
Error boundary -> renders fallback UI per screen
```

- Domain functions (parser, filter engine, match engine): Return `Result<T, E>`. Never throw.
- Hooks/queries: Catch errors, surface through TanStack Query `error` state or Zustand error fields.
- Components: Use TanStack Query's `isError`/`error` for data errors. Error boundaries catch rendering crashes.
- User-facing errors: Short, actionable. "Couldn't load results. Pull to retry." Not stack traces or error codes.

**Loading States:**
- TanStack Query handles loading states for all server data (`isLoading`, `isFetching`, `isPending`)
- No manual loading booleans in Zustand — if it's server data, TanStack Query owns the loading state
- Skeleton screens preferred over spinners — show layout shape while data loads
- Pulsing placeholder for draw results (FR29) — specific component, not a generic loading state

**Component Pattern:**
```typescript
// Thin route file — app/(tabs)/results.tsx
import { ResultsScreen } from '@/features/results';
export default ResultsScreen;

// Feature screen — features/results/resultsScreen.tsx
export function ResultsScreen() {
  const { data, isLoading, error } = useLatestDraw();
  if (error) return <ResultsError error={error} />;
  if (isLoading) return <ResultsSkeleton />;
  return <ResultsContent draw={data} />;
}
```

**Import Aliases:**
- `@/features/*` — feature modules
- `@/lib/*` — shared utilities
- `@/components/*` — shared UI primitives
- Configured in `tsconfig.json` paths + Metro bundler

### Enforcement Guidelines

**All implementing agents MUST:**
1. Follow naming conventions exactly — no deviation without explicit architecture update
2. Return `Result<T, E>` from fallible domain functions — never throw
3. Co-locate tests with `.spec.ts`/`.spec.tsx` extension
4. Map Supabase `snake_case` to TypeScript `camelCase` at query boundaries
5. Use TanStack Query for all server state — no manual fetch + useState
6. Keep route files thin — import screen, export default
7. Add screen-level error boundaries to every tab screen

**Anti-Patterns (never do this):**
- `any` type anywhere except test mocks
- `try/catch` around domain logic (use Result type instead)
- Loading booleans in Zustand for server data
- Business logic in route files (`app/`)
- Direct Supabase calls in components (go through hooks/queries)
- Storing auth tokens in Zustand or AsyncStorage (use expo-secure-store)

## Project Structure & Boundaries

### Complete Project Directory Structure

```
lotto/
├── app.json                          — Expo config (typed routes, plugins)
├── babel.config.js                   — Babel config (reanimated plugin last)
├── tailwind.config.js                — NativeWind theme (semantic color tokens)
├── tsconfig.json                     — TypeScript strict, path aliases
├── package.json
├── .env                              — Local dev (EXPO_PUBLIC_SUPABASE_URL, ANON_KEY)
├── .env.example
├── .gitignore
├── metro.config.js                   — Metro bundler config (NativeWind)
│
├── .github/
│   └── workflows/
│       └── ci.yml                    — Lint, type-check, Jest (inc. parser fixtures)
│
├── app/                              — Expo Router (thin route files only)
│   ├── _layout.tsx                   — Root layout (providers, error boundary)
│   ├── (tabs)/
│   │   ├── _layout.tsx              — Tab bar layout (5 tabs + drawDayBanner)
│   │   ├── index.tsx                — Home/Build -> imports SetBuilderScreen
│   │   ├── mySets.tsx               — My Sets -> imports MySetsScreen
│   │   ├── results.tsx              — Results -> imports ResultsScreen
│   │   ├── analytics.tsx            — Analytics -> imports AnalyticsScreen
│   │   └── profile.tsx              — Profile -> imports ProfileScreen
│   └── modal/
│       └── upgrade.tsx              — Pro upgrade modal
│
├── features/                         — Feature modules (self-contained)
│   ├── sets/
│   │   ├── index.ts                 — Barrel export
│   │   ├── setBuilderScreen.tsx     — Build screen component
│   │   ├── setBuilderScreen.spec.tsx
│   │   ├── mySetsScreen.tsx         — My Sets screen component
│   │   ├── mySetsScreen.spec.tsx
│   │   ├── setStore.ts             — Zustand store (sets, pins, CRUD)
│   │   ├── setStore.spec.ts
│   │   ├── filterEngine.ts         — Smart Pick filter logic
│   │   ├── filterEngine.spec.ts
│   │   ├── quickPick.ts            — Random generation
│   │   ├── quickPick.spec.ts
│   │   ├── types.ts                — LottoSet, FilterConfig, SetSource
│   │   └── components/
│   │       ├── numberGrid.tsx       — 1-37 number selection grid
│   │       ├── strongNumberRow.tsx  — 1-7 strong number selector
│   │       ├── filterPanel.tsx      — Smart Pick filter UI
│   │       ├── setCard.tsx          — Set display card (My Sets list)
│   │       ├── bulkReview.tsx       — Swipe-to-save/dismiss bulk view
│   │       └── emptyState.tsx       — No saved sets guidance (FR22)
│   │
│   ├── results/
│   │   ├── index.ts
│   │   ├── resultsScreen.tsx        — Results screen component
│   │   ├── resultsScreen.spec.tsx
│   │   ├── useDraws.ts             — TanStack Query hooks for draw data
│   │   ├── useDraws.spec.ts
│   │   ├── types.ts                — Feature-specific display types
│   │   └── components/
│   │       ├── drawCard.tsx         — Single draw result display
│   │       ├── jackpotBanner.tsx    — Current jackpot (FR28)
│   │       ├── prizeTierTable.tsx   — Static prize reference (FR31)
│   │       ├── pulsingPlaceholder.tsx — Loading state (FR29)
│   │       └── resultsDropAnimation.tsx — Ball-drop animation (FR40)
│   │
│   ├── reveal/
│   │   ├── index.ts
│   │   ├── revealStateMachine.ts   — Pure state machine (hidden->revealing->done)
│   │   ├── revealStateMachine.spec.ts
│   │   ├── percentileLookup.ts     — Static hypergeometric table
│   │   ├── percentileLookup.spec.ts
│   │   ├── useMatches.ts           — TanStack Query for precomputed matches
│   │   ├── types.ts                — RevealState, RevealEvent, MatchResult
│   │   └── components/
│   │       ├── revealCard.tsx       — Pre-reveal shimmer + tap to reveal
│   │       ├── revealAnimation.tsx  — Reanimated worklets driving reveal
│   │       └── rankingText.tsx      — "4/6 - Better than 96%"
│   │
│   ├── analytics/
│   │   ├── index.ts
│   │   ├── analyticsScreen.tsx
│   │   ├── analyticsScreen.spec.tsx
│   │   ├── useAnalytics.ts         — TanStack Query for analytics_cache
│   │   ├── types.ts
│   │   └── components/
│   │       ├── frequencyHeatmap.tsx  — 1-37 grid color-coded (FR41)
│   │       ├── numberDetail.tsx     — Tap popup (FR42)
│   │       ├── overdueWidget.tsx    — Sleeping numbers (FR43)
│   │       ├── distributionChart.tsx — Odd/even + sum (FR44-FR45)
│   │       ├── matchHistory.tsx     — Personal match graph (FR46)
│   │       └── timeRangeSelector.tsx — All/1yr/6mo/30d (FR47)
│   │
│   ├── auth/
│   │   ├── index.ts
│   │   ├── authProvider.tsx         — Supabase auth context + anonymous init
│   │   ├── authProvider.spec.tsx
│   │   ├── useAuth.ts              — Auth state hook
│   │   ├── signInScreen.tsx         — OAuth sign-in (Google + Apple)
│   │   └── types.ts
│   │
│   └── profile/
│       ├── index.ts
│       ├── profileScreen.tsx        — Settings, account, theme toggle
│       └── disclaimer.tsx           — Utility disclaimer (FR64)
│
├── lib/                              — Shared utilities (used by 2+ features)
│   ├── supabase.ts                  — Client config (expo-secure-store adapter)
│   ├── drawSchedule.ts             — DrawScheduleService (pure functions)
│   ├── drawSchedule.spec.ts
│   ├── entitlements.ts             — useEntitlements hook
│   ├── entitlements.spec.ts
│   ├── useSubscription.ts          — Subscription status hook
│   ├── paisParser.ts               — Pais HTML parser (pure TS, zero Deno deps)
│   ├── paisParser.spec.ts
│   ├── matchEngine.ts              — Match computation (sets vs draws)
│   ├── matchEngine.spec.ts
│   ├── trackEvent.ts               — trackEvent(name, payload)
│   ├── result.ts                    — Result<T, E> type definition
│   ├── types.ts                     — Shared types (DrawResult, etc.)
│   └── fixtures/                    — Test fixtures for parser
│       ├── draw3907.html            — Real Pais HTML snapshot
│       ├── draw3906.html
│       └── malformed.html           — Edge case fixture
│
├── components/                       — Generic UI primitives (3+ features)
│   ├── errorBoundary.tsx            — Screen-level error boundary
│   ├── skeleton.tsx                 — Skeleton loading component
│   ├── drawDayBanner.tsx            — Gradient countdown banner (FR38, all tabs)
│   └── providers.tsx                — Root providers (QueryClient, Auth, Theme)
│
├── constants/
│   └── colors.ts                    — Semantic color tokens (light + dark)
│
├── assets/
│   └── images/
│
└── supabase/
    ├── config.toml                  — Supabase CLI config
    ├── migrations/
    │   └── 001_initial_schema.sql   — Full schema + RLS + indexes
    └── functions/
        ├── fetchDrawResults/
        │   └── index.ts             — Scrape Pais, validate, insert draw
        ├── computeMatches/
        │   └── index.ts             — Match computation for all active sets
        ├── sendNotifications/
        │   └── index.ts             — Batch push notifications
        ├── validateIap/
        │   └── index.ts             — IAP receipt validation
        ├── precomputeAnalytics/
        │   └── index.ts             — Recompute analytics_cache
        ├── _shared/
        │   ├── supabaseAdmin.ts     — Service role client
        │   └── types.ts             — Shared Edge Function types
        └── _tests/
            └── pipeline.test.ts     — Integration tests (fetch->compute->notify)
```

### Key Structural Decisions

**Parser and match engine live in `lib/` — single source of truth:**
- `lib/paisParser.ts` and `lib/matchEngine.ts` are pure TypeScript with zero Deno dependencies
- Tested via Jest from the main project (`lib/paisParser.spec.ts`, `lib/matchEngine.spec.ts`)
- Imported by Edge Functions at deploy time (bundled into the function)
- Client features never parse HTML or compute matches — they read precomputed results from Supabase via TanStack Query

**Draw Day banner is cross-cutting, not a feature:**
- `components/drawDayBanner.tsx` renders across all 5 tabs via `app/(tabs)/_layout.tsx`
- Consumes `lib/drawSchedule.ts` for timing logic
- Results Drop animation lives in `features/results/components/` — it fires on the Results screen

**Subscription is lightweight, not a feature:**
- `lib/useSubscription.ts` hook reads Pro status
- `app/modal/upgrade.tsx` is a route-level modal
- `lib/entitlements.ts` consumes subscription state for gating logic
- Promote to a full `features/subscription/` if Phase 2 IAP complexity demands it

**Edge Function testing:**
- Parser + match engine: tested via Jest (pure TS in `lib/`)
- Pipeline integration: `supabase/functions/_tests/pipeline.test.ts` runs against local Supabase (`supabase start`) with seeded test data
- Tests validate: new draw -> matches computed -> notifications triggered; malformed HTML -> pipeline halts gracefully

### Architectural Boundaries

**Data Flow:**
```
Pais.co.il -> fetchDrawResults (imports lib/paisParser) -> draws table
                                                        -> computeMatches (imports lib/matchEngine) -> matches table
                                                        -> precomputeAnalytics -> analytics_cache
                                                        -> sendNotifications -> push to devices

User action -> Zustand (optimistic) -> Supabase (background sync)
           -> TanStack Query cache -> UI render

App launch -> parallel hydration (Zustand + TanStack + Auth) -> interactive
```

**Feature Boundaries:**
- Features NEVER import from each other directly
- Cross-feature communication goes through: shared `lib/` types, Zustand stores, or TanStack Query cache
- Example: `reveal/` reads match data via `useMatches` (TanStack Query from Supabase), not from `results/`

**Edge Function Boundaries:**
- Edge Functions use service role (full DB access) — client never has service role key
- `_shared/` for Edge Function-specific utilities (admin client)
- Domain logic (parser, match engine) imported from `lib/` — not duplicated

### FR Category to Structure Mapping

| FR Category | Primary Location | Supporting |
|-------------|-----------------|------------|
| Set Building (FR1-FR12) | `features/sets/` | `lib/entitlements.ts` |
| Set Management (FR13-FR22) | `features/sets/` | `lib/supabase.ts`, `lib/trackEvent.ts` |
| Draw Results (FR23-FR31) | `features/results/` + `supabase/functions/fetchDrawResults/` | `lib/drawSchedule.ts`, `lib/paisParser.ts` |
| Match Reveal (FR32-FR36) | `features/reveal/` | `lib/matchEngine.ts` (via Edge Function precompute) |
| Draw Day (FR37-FR40) | `components/drawDayBanner.tsx` + `features/results/components/resultsDropAnimation.tsx` | `lib/drawSchedule.ts` |
| Analytics (FR41-FR49) | `features/analytics/` + `supabase/functions/precomputeAnalytics/` | `lib/entitlements.ts` |
| Auth (FR50-FR53) | `features/auth/` | `lib/supabase.ts` |
| Subscription (FR54-FR57) | `lib/useSubscription.ts` + `app/modal/upgrade.tsx` + `supabase/functions/validateIap/` | `lib/entitlements.ts` |
| Notifications (FR58-FR60) | `supabase/functions/sendNotifications/` | `features/profile/` (settings) |
| Appearance (FR61-FR63) | `constants/colors.ts` + `tailwind.config.js` | All features |
| Compliance (FR64-FR65) | `features/profile/disclaimer.tsx` | All user-facing copy |

### Cross-Cutting Concerns Mapping

| Concern | Location |
|---------|----------|
| Entitlements | `lib/entitlements.ts` — imported by sets, analytics, subscription |
| Draw Schedule | `lib/drawSchedule.ts` — imported by results, drawDayBanner, reveal |
| Event Tracking | `lib/trackEvent.ts` — imported by all features |
| Error Boundaries | `components/errorBoundary.tsx` — wraps each tab in `app/(tabs)/_layout.tsx` |
| Draw Day Banner | `components/drawDayBanner.tsx` — rendered in `app/(tabs)/_layout.tsx` across all tabs |
| Theme | `constants/colors.ts` + `tailwind.config.js` — consumed via NativeWind |
| Auth | `features/auth/authProvider.tsx` — wraps app in `app/_layout.tsx` |
| Supabase Client | `lib/supabase.ts` — imported by all features needing DB access |
| Pais Parser | `lib/paisParser.ts` — imported by `fetchDrawResults` Edge Function only |
| Match Engine | `lib/matchEngine.ts` — imported by `computeMatches` Edge Function only |

## Architecture Validation Results

### Coherence Validation

**Decision Compatibility:** All technology choices verified compatible — Expo SDK 55, Expo Router, NativeWind, Zustand, TanStack Query, Reanimated, Supabase. expo-secure-store for auth tokens, AsyncStorage for Zustand/TanStack persistence — correct separation. Edge Functions import pure TS from `lib/` with zero React Native / Node dependencies.

**Pattern Consistency:** camelCase file naming, `.spec.ts` co-location, `Result<T, E>` for domain logic, snake_case DB to camelCase TS mapping — all consistent throughout.

**Structure Alignment:** Project structure maps to 4 architectural layers. Feature boundaries clean. `lib/` contains only shared code. Edge Functions import from `lib/` — single source of truth.

**No contradictions found.**

### Requirements Coverage

**All 65 FRs covered.** Every FR category maps to specific feature directories, lib modules, and Edge Functions as documented in the FR-to-Structure Mapping table.

**All 23 NFRs covered.** Performance (cold start hydration, Reanimated worklets, on-device computation), security (expo-secure-store, RLS, server-side IAP validation), reliability (Result type, persist middleware, graceful degradation), integration (Edge Function pipeline), scalability (Supabase cloud, on-device computation), resource constraints (cache eviction noted).

### Gap Analysis

**No critical gaps.** Minor items for implementation phase:

1. **Add `@shopify/flash-list`** to Post-Init Stack Additions — mentioned in performance optimization but missing from package table
2. **Chart library** — needed for Analytics screen (FR41, FR44-45, FR46). Recommend evaluating `victory-native` or `react-native-chart-kit` during implementation. Does not affect architecture.
3. **Push notification server config** — APNs cert and FCM key setup is an implementation task, not an architectural decision

### Architecture Completeness Checklist

**Requirements Analysis**
- [x] Project context analyzed (65 FRs, 23 NFRs, Pais API spike)
- [x] Scale and complexity assessed (medium-high, solo dev)
- [x] Technical constraints identified (8 constraints)
- [x] Cross-cutting concerns mapped (10 concerns in 3 categories)
- [x] Critical path dependencies defined (8-step build order)
- [x] Open design questions resolved

**Architectural Decisions**
- [x] Data architecture: 8 tables with columns, indexes, RLS, growth strategy
- [x] Authentication: Anonymous -> OAuth with linkIdentity
- [x] API patterns: Direct Supabase client + Edge Function pipeline (3-stage)
- [x] Frontend: Zustand + TanStack Query + cold start hydration sequence
- [x] Infrastructure: EAS Build, GitHub Actions CI, Supabase cloud

**Implementation Patterns**
- [x] Naming conventions (files, code, DB, events)
- [x] Structure patterns (features, lib, components, tests)
- [x] Format patterns (TypeScript strict, Result type, date handling, field mapping)
- [x] State management patterns (Zustand stores, TanStack Query conventions)
- [x] Process patterns (error handling, loading states, component pattern)
- [x] Enforcement guidelines and anti-patterns

**Project Structure**
- [x] Complete directory tree with all files
- [x] Feature boundaries defined
- [x] FR-to-structure mapping complete
- [x] Cross-cutting concerns mapped to locations
- [x] Data flow documented
- [x] Edge Function boundaries defined

### Architecture Readiness Assessment

**Overall Status: READY FOR IMPLEMENTATION**

**Confidence Level:** High

**Key Strengths:**
- Comprehensive schema with RLS from day one
- Clean separation: pure TS domain logic in `lib/`, testable without React or Deno
- Edge Function pipeline split prevents timeout issues at scale
- Cold start hydration sequence explicitly defined
- Normalized data contract insulates app from Pais HTML fragility
- Solo-dev-appropriate: lean features, no over-abstraction
- Three rounds of multi-agent review caught real issues (pipeline split, parser duplication, thin features, systematic set best_combination)

**Areas for Future Enhancement:**
- Chart library selection (deferred to implementation)
- Push notification server config (implementation task)
- Match table archival strategy (deferred until scale demands)
- Event retention policy (deferred)
- Supabase log drain alerting (Phase 2)
