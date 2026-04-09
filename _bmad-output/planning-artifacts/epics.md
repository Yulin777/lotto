---
stepsCompleted: ['step-01-validate-prerequisites', 'step-02-design-epics', 'step-03-create-stories']
inputDocuments: ['_bmad-output/planning-artifacts/prd.md', '_bmad-output/planning-artifacts/architecture.md', '_bmad-output/planning-artifacts/ux-design-specification.md']
---

# lotto - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for lotto, decomposing the requirements from the PRD, UX Design, and Architecture into implementable stories.

## Requirements Inventory

### Functional Requirements

FR1: User can select numbers from a grid to manually build a set (1-37 for regular numbers, 1-7 for Strong Number)
FR2: User can configure variable set sizes (6, 8, 10, or 12 numbers) for systematic play
FR3: System displays a "Covers X combinations" badge when user selects systematic set sizes (8/10/12)
FR4: [DEFERRED Phase 2] User can toggle Double Lotto mode on a set
FR5: [DEFERRED Phase 2] System displays a neutral factual comparison when toggling Double Lotto
FR6: User can generate a random set via Quick Pick (free, unlimited)
FR7: User can generate a filtered set via Smart Pick by configuring Pro filters (hot/cold weighting, overdue priority, pair synergy, odd/even ratio, high/low balance, sum range, prime number bias)
FR8: User can see how many filters were applied to a generated set ("Improvements Used" counter)
FR9: User can clear all selections and start over
FR10: User can generate up to 20 sets in bulk via Smart Pick using a single filter configuration applied to all sets
FR11: User can save individual sets from a bulk generation by swiping to save (right swipe)
FR12: User can dismiss unwanted sets from bulk generation by swiping to discard (left swipe)
FR13: User can save a set to their persistent collection
FR14: User can view all saved sets with type indicators and number display
FR15: User can pin/favorite sets to prioritize them at the top of My Sets
FR16: User can delete a saved set with confirmation
FR17: User can access saved sets while offline
FR18: Saved sets sync to cloud in the background when connectivity is available
FR19: System enforces set limits based on subscription tier (10 free, unlimited Pro)
FR20: System enforces Smart Pick limits based on subscription tier (3/week free, unlimited Pro)
FR21: System prevents saving beyond free tier set limit during bulk review and communicates upgrade path
FR22: System guides the user when they have no saved sets (empty state)
FR23: System fetches draw results from Pais.co.il after each draw (Tuesday and Saturday)
FR24: System validates fetched draw data before storing (number ranges, no duplicates, completeness)
FR25: System stores all historical draw results (not just latest) for analytics and future back-testing
FR26: User can view the latest draw results with winning numbers and Strong Number
FR27: User can browse past draw results, not just the latest
FR28: User can view current jackpot amount on the Results screen
FR29: System displays a pulsing placeholder when results are expected but not yet available
FR30: System sends push notifications when new draw results are available
FR31: Results screen includes a static Lotto prize tier reference table
FR32: After a draw, user's saved sets appear in a pre-reveal state (greyed out / shimmering)
FR33: User can tap a saved set to trigger the Match Reveal animation (sequential number lighting, haptic feedback per match, Strong Number revealed last with dramatic pause)
FR34: After reveal, user sees match count and percentile ranking. For systematic sets, system finds the best match across all combinations and displays that result
FR35: Each set is revealed individually by user tap — no auto-reveal or batch reveal
FR36: After Match Reveal, user can navigate directly to set building with context to refine their approach
FR37: System activates Draw Day Mode at midnight on Tuesdays and Saturdays
FR38: During Draw Day Mode, a warm gradient countdown banner appears across all screens
FR39: During Draw Day Mode, the save action becomes "Lock In Before Draw"
FR40: When results arrive, winning numbers animate in via Results Drop (ball-by-ball animation with confetti and haptic pulse)
FR41: User can view number frequency heatmap (1-37 grid, color-coded hot to cold)
FR42: User can tap a number in the heatmap to see detail popup (last 10 appearances, trend arrow)
FR43: User can view overdue/sleeping numbers widget showing days since each number was last drawn
FR44: User can view odd/even distribution chart from historical draw data
FR45: User can view sum distribution chart with golden zone (100-130) highlighted
FR46: User can view personal match history graph showing match rates over time
FR47: User can select time range for analytics data (All Time, Last Year, Last 6 Months, Last 30 Days)
FR48: Free tier users see analytics for last 50 draws; Pro users see full history
FR49: Analytics data derives from Pais pipeline data. All analytics stats precomputed server-side — client fetches precomputed results
FR50: User can use the app anonymously without creating an account
FR51: System prompts for authentication only when a feature requires it (cloud sync, Pro subscription)
FR52: User can upgrade from anonymous to authenticated account without losing data
FR53: User can manage their profile and app settings
FR54: User can subscribe to Pro via App Store / Play Store in-app purchase
FR55: User can access a 7-day free trial of Pro features
FR56: System gates Pro features with appropriate UI indicators (lock badges, gradient borders)
FR57: Free tier users receive weekly renewable feature samples (3 Smart Picks/week)
FR58: User receives push notification when draw results are available
FR59: User can enable/disable notifications in app settings
FR60: Notifications respect OS-level permission settings
FR61: User can switch between light and dark mode
FR62: App appearance changes consistently across all screens when mode is switched
FR63: App layout is architecturally ready for RTL languages (scaffolded but not translated in Phase 1)
FR64: App displays a disclaimer clarifying it is a utility, not a gambling app
FR65: All user-facing copy avoids gambling-suggestive language per App Store compliance requirements

### NonFunctional Requirements

NFR1: True cold start to first interactive frame completes in <3 seconds on target devices
NFR2: Single set generation completes in <2 seconds on devices from the last 4 years; <4 seconds on minimum supported devices
NFR3: Bulk generation of 20 sets completes in <5 seconds on-device
NFR4: Match Reveal animation runs at 60fps on UI thread with zero JS bridge crossings
NFR5: Results Drop animation runs at 60fps on UI thread
NFR6: Screen transitions and tab switching complete in <300ms
NFR7: TanStack Query hydrates cached draw results from AsyncStorage on cold start — no loading spinner for previously fetched data
NFR8: Local Zustand state update + UI reflects saved set within 100ms; cloud sync is non-blocking background operation
NFR9: All network communication uses HTTPS/TLS
NFR10: Auth tokens managed exclusively by Supabase client — never stored in plain text, Zustand, or application logs
NFR11: Supabase RLS enforces that users can only access their own sets and profile data
NFR12: IAP receipts validated server-side via Edge Function. Pro access granted optimistically, validated within 60 seconds
NFR13: Pais pipeline failure does not crash the app or display incorrect data — graceful degradation to placeholder state
NFR14: App remains fully functional for set building, management, and offline viewing during network outages
NFR15: No data loss on app crash or force-kill — Zustand persist and TanStack Query persister ensure state survives
NFR16: Draw-day mode activates reliably using device time with serverTimeOffset correction
NFR17: Pais data pipeline poll interval <=15 minutes during expected result windows
NFR18: Pipeline tolerates Pais.co.il page structure changes without crashing — validation rejects malformed data
NFR19: Pipeline deployed as Supabase Edge Function — hot-swappable without app update
NFR20: App Store / Play Store IAP integration handles all subscription lifecycle events
NFR21: Architecture supports growth to 10K WAU without infrastructure changes
NFR22: All computation-heavy operations run on-device — server load scales with data sync, not computation
NFR23: App memory footprint stays under 150MB active; AsyncStorage total under 10MB

### Additional Requirements

From Architecture:

- AR1: Project initialization via `npx create-expo-app@latest lotto --template tabs` with post-init configuration (typed routes, strict TS, Reanimated babel plugin, NativeWind)
- AR2: Port Supabase credentials from existing project (.env with EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY)
- AR3: Install and configure post-init stack: nativewind, zustand, @tanstack/react-query, @supabase/supabase-js, expo-secure-store, react-native-reanimated, react-native-gesture-handler, expo-haptics, expo-notifications, lucide-react-native, @shopify/flash-list, @testing-library/react-native
- AR4: Supabase schema creation with 7 tables (draws, sets, matches, usage_limits, subscriptions, events, analytics_cache) + RLS policies + indexes. Note: draws_extra and is_double deferred to Phase 2
- AR5: Supabase anonymous auth via signInAnonymously() on first launch, linkIdentity() for OAuth upgrade (Google + Apple)
- AR6: expo-secure-store adapter for Supabase auth token storage (not AsyncStorage)
- AR7: Three-domain storage architecture: Zustand persist (client), TanStack Query persister (server cache), expo-secure-store (auth)
- AR8: Cold start hydration sequence: app shell immediate, parallel hydration of Zustand + TanStack + Auth, screens populate as data arrives
- AR9: Edge Function pipeline: fetchDrawResults (cron), computeMatches (chained), sendNotifications (chained), precomputeAnalytics (chained), validateIap (client-triggered)
- AR10: Pais HTML parser in lib/paisParser.ts — pure TS, zero Deno deps, returns Result<DrawResult, ParseError>, imported by Edge Functions
- AR11: Match engine in lib/matchEngine.ts — pure TS, computes matches for sets vs draws, handles systematic sets (best combination with lexicographic tie-breaking)
- AR12: DrawScheduleService in lib/drawSchedule.ts — pure function module for draw timing, draw-day mode, stale checking
- AR13: useEntitlements hook in lib/entitlements.ts — contextual gating with gateReason for upgrade prompts
- AR14: Result<T, E> type pattern for all fallible domain operations — never throw from domain logic
- AR15: GitHub Actions CI: lint, type-check, Jest tests (including parser fixtures) on every push
- AR16: Path aliases: @/features/*, @/lib/*, @/components/* configured in tsconfig.json + Metro
- AR17: Feature modules self-contained with barrel exports, no circular imports between features
- AR18: Thin route files in app/ — import screen component, export default, no logic
- AR19: Screen-level error boundaries wrapping each tab screen
- AR20: Pais parser fixture tests with real HTML snapshots for regression detection
- AR21: Server-side usage limit tracking in usage_limits table (not client-side, not gameable)

### UX Design Requirements

- UX-DR1: Number grid dynamic cell sizing: cellSize = (screenWidth - 2*screenPadding - 6*gap) / 7. Never hardcoded pixels. Text scales with system font preferences independently.
- UX-DR2: Courier font (system) at weight 600 for all number rendering — grid cells, set cards, draw results, jackpot display
- UX-DR3: Set card left accent stripe (4px): purple for Guru Pick, red for Quick Pick, grey for Manual
- UX-DR4: 5-tab layout with Build as center oversized FAB. Tab order: My Sets, Results, Build (center), Analytics, Profile. No screen titles.
- UX-DR5: Guru Pick as full-screen Expo Router modal (app/modal/guruPick.tsx). Forced dark theme (#08080E). 7 filter cards with star counter. X to close.
- UX-DR6: Match Reveal 8-step choreography: pre-reveal shimmer -> tap -> card expansion (300ms) -> sequential number reveal (500ms each) -> dramatic pause (800ms) -> Strong Number -> results summary (400ms) -> post-reveal CTA. Total ~6-7s.
- UX-DR7: Results Drop ball-by-ball animation with confetti burst on Results screen when new draw arrives
- UX-DR8: Quick Pick staggered number animation onto grid (50ms per number) with haptic confirmation
- UX-DR9: Draw Day warm gradient banner edge-to-edge (extending behind transparent status bar). Countdown HH:MM. Center FAB pulse. "Lock In Before Draw" replaces "Save".
- UX-DR10: Three mode shifts with distinct visual signatures: Normal->Guru Pick (dark modal), Normal->Draw Day (gradient banner), Pre-reveal->Reveal (sequential lighting)
- UX-DR11: Pro gating visual: blur (4px) + gradient border (purple->cyan) + lock icon for locked content. Inline contextual text for limit hits ("3/3 used this week").
- UX-DR12: Skeleton screens for all loading states — never spinners. Pulsing placeholder for pending results.
- UX-DR13: Transparent status bar overlay (translucent={true}). Text color adapts to background context.
- UX-DR14: Semantic color tokens in tailwind.config.js matching PRD palette. Dark mode via NativeWind dark: variant.
- UX-DR15: Haptic feedback language: light tap (button press), medium impact (number selected, reveal match), heavy impact (Strong Number match), success (set saved), none (reveal miss)
- UX-DR16: First-launch flow: app opens -> Build screen -> first-visit prompt "Tap Quick Pick to generate your first set" -> Quick Pick -> Save -> one-time Guru Pick nudge. No onboarding carousel.
- UX-DR17: Post-reveal CTA: "Refine Your Filters" or "Build a new set" — always closes the loop back to Build
- UX-DR18: Jackpot display: full-width card, large Courier bold, golden shimmer glide animation on Results screen
- UX-DR19: Analytics: frequency heatmap (37 circles, hot-red to cold-indigo), overdue widget, time range pill tabs. Pro-gated content blurred with gradient border.
- UX-DR20: Selected number cells: filled primary red + subtle elevation shadow (pop effect). Unselected: flat, border only.
- UX-DR21: Color contrast rules: Red, Green, Gold always used as background/fill with white text on top — never as text color on light backgrounds (accessibility)
- UX-DR22: Reduce Motion support: AccessibilityInfo.addEventListener('reduceMotionChanged') reactive listener. All animations skip to final state when enabled.
- UX-DR23: Minimum 44x44pt touch targets on all interactive elements. Grid cells use hitSlop for comfortable touch. Tab bar icons 48x48pt minimum.
- UX-DR24: Screen reader support: accessibilityLabel on number cells, accessibilityRole="button" on interactive elements, announceForAccessibility during reveal
- UX-DR25: 5-device test matrix: iPhone SE 375pt, iPhone 15 393pt, iPhone 15 Pro Max 430pt, Pixel 7a 412dp, Galaxy S24 Ultra 480dp
- UX-DR26: Logical layout properties (start/end instead of left/right) for future RTL support. I18nManager.forceRTL() ready.
- UX-DR27: Empty states: always show one clear action. My Sets: "Tap Quick Pick to generate your first set" + CTA. Results: skeleton draw cards. Analytics: "Analytics appear after first draw".
- UX-DR28: Confirmation patterns: no confirmation for save (instant, reversible). Delete: bottom sheet with red Delete + Cancel. Clear grid: no confirmation.
- UX-DR29: Button hierarchy: one primary per screen (full-width, primary fill). Secondary (surface fill, border). Tertiary (smaller). Destructive (text-only red). FAB (54px circle).
- UX-DR30: Spring physics (withSpring) for responsive UI interactions. Choreographed timing (withDelay + withTiming) for narrative sequences. Never spring on choreographed sequences.

### FR Coverage Map

| FR | Epic | Description |
|----|------|-------------|
| FR1 | 2 | Number grid selection |
| FR2 | 2 | Variable set sizes |
| FR3 | 2 | Combination badge |
| FR4 | DEFERRED | Double Lotto toggle |
| FR5 | DEFERRED | Double Lotto comparison |
| FR6 | 2 | Quick Pick |
| FR7 | 6 | Smart Pick filters |
| FR8 | 6 | Improvements Used counter |
| FR9 | 2 | Clear selections |
| FR10 | 6 | Bulk generation |
| FR11 | 6 | Swipe to save |
| FR12 | 6 | Swipe to dismiss |
| FR13 | 2 | Save set |
| FR14 | 2 | View saved sets |
| FR15 | 2 | Pin/favorite |
| FR16 | 2 | Delete with confirmation |
| FR17 | 2 | Offline access |
| FR18 | 8 | Cloud sync |
| FR19 | 9 | Set limits |
| FR20 | 9 | Smart Pick limits |
| FR21 | 9 | Bulk save limit |
| FR22 | 2 | Empty state |
| FR23 | 3 | Fetch results |
| FR24 | 3 | Validate data |
| FR25 | 3 | Store historical |
| FR26 | 3 | View latest |
| FR27 | 3 | Browse past |
| FR28 | 3 | Jackpot display |
| FR29 | 3 | Pulsing placeholder |
| FR30 | 10 | Push notification |
| FR31 | 3 | Prize tier table |
| FR32 | 4 | Pre-reveal state |
| FR33 | 4 | Match Reveal animation |
| FR34 | 4 | Percentile ranking |
| FR35 | 4 | Individual reveal |
| FR36 | 4 | Post-reveal CTA |
| FR37 | 5 | Draw Day activation |
| FR38 | 5 | Gradient banner |
| FR39 | 5 | Lock In CTA |
| FR40 | 5 | Results Drop animation |
| FR41 | 7 | Frequency heatmap |
| FR42 | 7 | Number detail popup |
| FR43 | 7 | Overdue widget |
| FR44 | 7 | Odd/even chart |
| FR45 | 7 | Sum distribution |
| FR46 | 7 | Match history graph |
| FR47 | 7 | Time range selector |
| FR48 | 7 | Analytics depth gating |
| FR49 | 7 | Precomputed analytics |
| FR50 | 1 | Anonymous auth |
| FR51 | 8 | Auth prompts |
| FR52 | 8 | Auth upgrade |
| FR53 | 8 | Profile management |
| FR54 | 9 | IAP subscription |
| FR55 | 9 | 7-day trial |
| FR56 | 9 | Pro UI indicators |
| FR57 | 9 | Weekly samples |
| FR58 | 10 | Results notification |
| FR59 | 10 | Notification toggle |
| FR60 | 10 | OS permissions |
| FR61 | 1 | Dark/light mode |
| FR62 | 1 | Consistent theming |
| FR63 | 1 | RTL-ready layout |
| FR64 | 1 | Disclaimer |
| FR65 | 1 | Compliant copy |

## Epic List

### Epic 1: Project Foundation & App Shell
User can launch the app, see a 5-tab layout with Build as center FAB, navigate between tabs, and experience the design system (dark/light mode, semantic tokens, Courier numbers). Silent anonymous auth happens on first launch.
**FRs covered:** FR50, FR61, FR62, FR63, FR64, FR65
**ARs covered:** AR1-AR3, AR5-AR8, AR14-AR19
**UX-DRs covered:** UX-DR4, UX-DR13, UX-DR14, UX-DR26, UX-DR29

### Epic 2: Build Your Set
User can build a set by tapping numbers on a 37-number grid, select a Strong Number (1-7), generate a random set via Quick Pick, clear selections, and save sets to a persistent collection. Includes variable set sizes (6/8/10/12) with combination badge.
**FRs covered:** FR1, FR2, FR3, FR6, FR9, FR13, FR14, FR15, FR16, FR17, FR22
**ARs covered:** AR4 (sets table + RLS)
**UX-DRs covered:** UX-DR1, UX-DR2, UX-DR3, UX-DR8, UX-DR15, UX-DR16, UX-DR20, UX-DR23, UX-DR24, UX-DR27, UX-DR28, UX-DR30

### Epic 3: Pais Data Pipeline & Draw Results
System fetches draw results from Pais.co.il via Edge Function, validates, and stores them. User can view latest and past draw results, see current jackpot, and see pulsing placeholders when results are pending. Prize tier table included.
**FRs covered:** FR23, FR24, FR25, FR26, FR27, FR28, FR29, FR31
**ARs covered:** AR4 (draws table + analytics_cache), AR9 (fetchDrawResults + precomputeAnalytics), AR10, AR12, AR20
**UX-DRs covered:** UX-DR7, UX-DR12, UX-DR18

### Epic 4: Match Reveal Experience
After a draw, saved sets appear in pre-reveal state (shimmer). User taps to trigger the Match Reveal animation — sequential number lighting, haptics, Strong Number dramatic pause, percentile ranking. Post-reveal CTA links back to Build.
**FRs covered:** FR32, FR33, FR34, FR35, FR36
**ARs covered:** AR9 (computeMatches), AR11
**UX-DRs covered:** UX-DR6, UX-DR10, UX-DR15, UX-DR17, UX-DR22, UX-DR30

### Epic 5: Draw Day Experience
System activates Draw Day Mode at midnight Tue/Sat. Warm gradient banner with countdown appears across all tabs. Save becomes "Lock In Before Draw." Center FAB pulses. Results Drop animation fires when results arrive.
**FRs covered:** FR37, FR38, FR39, FR40
**ARs covered:** AR12 (DrawScheduleService)
**UX-DRs covered:** UX-DR9, UX-DR10

### Epic 6: Guru Pick & Smart Filters
User can open Guru Pick full-screen dark modal, configure 7 filters (hot/cold, overdue, pair synergy, odd/even, high/low, sum range, prime bias), see star counter, and generate filtered sets. Includes bulk generation (20 sets) with swipe save/dismiss.
**FRs covered:** FR7, FR8, FR10, FR11, FR12
**UX-DRs covered:** UX-DR5, UX-DR10, UX-DR30

### Epic 7: Analytics Dashboard
User can view frequency heatmap, tap numbers for detail popup, see overdue numbers, odd/even distribution, sum distribution with golden zone, personal match history, and filter by time range. Precomputed server-side data.
**FRs covered:** FR41, FR42, FR43, FR44, FR45, FR46, FR47, FR48, FR49
**ARs covered:** AR9 (precomputeAnalytics), AR4 (analytics_cache table)
**UX-DRs covered:** UX-DR19

### Epic 8: Cloud Sync & Auth Upgrade
Saved sets sync to cloud in background. User can upgrade from anonymous to authenticated (Google/Apple OAuth) without losing data. Profile management and settings.
**FRs covered:** FR18, FR51, FR52, FR53
**ARs covered:** AR5 (linkIdentity), AR6
**UX-DRs covered:** UX-DR27

### Epic 9: Pro Subscription & Gating
User can subscribe to Pro via IAP, access 7-day trial. System enforces set limits (10 free), Smart Pick limits (3/week), and analytics depth limits. Pro-gated content shows blur + gradient border + lock. Contextual upgrade prompts.
**FRs covered:** FR19, FR20, FR21, FR54, FR55, FR56, FR57
**ARs covered:** AR9 (validateIap), AR13 (useEntitlements), AR21, AR4 (usage_limits + subscriptions tables)
**UX-DRs covered:** UX-DR11

### Epic 10: Push Notifications
User receives push notifications when draw results are available. Can enable/disable in settings. Notifications respect OS permissions. Personalized: "Your set matched 3 — tap to reveal."
**FRs covered:** FR30, FR58, FR59, FR60
**ARs covered:** AR9 (sendNotifications)
**UX-DRs covered:** UX-DR16

---

## Epic 1: Project Foundation & App Shell

User can launch the app, see a 5-tab layout with Build as center FAB, navigate between tabs, and experience the design system (dark/light mode, semantic tokens, Courier numbers). Silent anonymous auth happens on first launch.

### Story 1.1: Initialize Expo Project with Core Dependencies

As a developer,
I want a clean Expo project with all required dependencies installed and configured,
So that all future stories have a solid foundation to build on.

**Acceptance Criteria:**

**Given** no existing project
**When** `npx create-expo-app@latest lotto --template tabs` is run and configured
**Then** project initializes with Expo Router tab navigation
**And** typed routes enabled in app.json (`experiments.typedRoutes: true`)
**And** strict TypeScript enabled in tsconfig.json
**And** path aliases configured (@/features/*, @/lib/*, @/components/*) in tsconfig.json + Metro
**And** all post-init packages installed: nativewind, tailwindcss, zustand, @tanstack/react-query, @tanstack/query-async-storage-persister, @supabase/supabase-js, expo-secure-store, @react-native-async-storage/async-storage, react-native-reanimated, react-native-gesture-handler, expo-haptics, expo-notifications, lucide-react-native, @shopify/flash-list, @testing-library/react-native
**And** Reanimated babel plugin added as last plugin in babel.config.js
**And** NativeWind configured with metro.config.js integration
**And** Supabase credentials ported to .env (EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY) with .env.example
**And** lib/supabase.ts created with expo-secure-store auth adapter
**And** lib/result.ts created with Result<T, E> type definition
**And** lib/trackEvent.ts created with trackEvent(name, payload) function signature (events table migration included)
**And** lib/types.ts created with shared types (DrawResult, LottoSet placeholders)
**And** GitHub Actions CI workflow (ci.yml) runs lint + type-check + Jest on every push
**And** at least one smoke test exists (app renders without crashing) to validate the CI pipeline
**And** Supabase migration 001 creates `events` table with RLS (users insert own, read restricted to service role)

### Story 1.2: Design System & Theme Configuration

As a user,
I want the app to have a polished dark/light mode with consistent styling,
So that the app feels premium and I can use my preferred theme.

**Acceptance Criteria:**

**Given** the initialized project from Story 1.1
**When** the user launches the app
**Then** semantic color tokens from the PRD palette are configured in tailwind.config.js: bg, surface, surfaceElevated, text, textSecondary, textMuted, border, primary, primaryLight, strong, success, miss, pro
**And** dark mode works via NativeWind `dark:` variant with both light and dark values for all tokens
**And** Courier font at weight 600 is configured for number rendering
**And** a sample number component renders in Courier 600 and is visually verified on both iOS and Android
**And** typography scale tokens defined: heading (24px/700), subheading (18px/600), body (16px/400), bodySmall (14px/400), caption (12px/500), number (20px/700), numberLarge (28px/700)
**And** spacing tokens defined: touch (44px), cardPadding (16px), cardGap (12px), sectionGap (24px), screenPadding (16px)
**And** border radius tokens defined: sm (8px), md (12px), lg (16px), xl (24px), full (9999px)
**And** elevation tokens defined for light mode card shadows; dark mode uses border instead
**And** logical layout properties (start/end) are used instead of left/right throughout
**And** transparent status bar overlay configured (translucent={true}) with adaptive text color
**And** theme preference stored in Zustand with persist middleware (key: 'ui-storage')

### Story 1.3: 5-Tab Navigation with Center FAB & Modal Routes

As a user,
I want to navigate between app sections using a 5-tab bar with Build as the prominent center action,
So that I can easily access all features and building a set feels like the primary action.

**Acceptance Criteria:**

**Given** the design system is configured from Story 1.2
**When** the user opens the app
**Then** 5 tabs are visible: My Sets, Results, Build (center FAB), Analytics, Profile
**And** Build tab is an oversized FAB (54px circle, primary fill, + icon)
**And** tab bar is always visible and never hides on scroll
**And** tab state is preserved on switch-back (no remount)
**And** no screen titles are shown (active tab icon provides context)
**And** each tab screen is wrapped in a screen-level error boundary (components/errorBoundary.tsx)
**And** route files in app/(tabs)/ are thin wrappers importing placeholder screens from features/
**And** Lucide icons are used for tab icons
**And** button hierarchy follows UX spec: primary (full-width, primary fill, white text), secondary (surface fill, border), tertiary (smaller), destructive (text-only red), FAB (54px circle)
**And** modal routes are scaffolded: app/modal/guruPick.tsx and app/modal/upgrade.tsx as empty placeholder modals with presentation: 'modal' and X button to close
**And** all screens respect react-native-safe-area-context insets

### Story 1.4: Anonymous Auth & Root Providers

As a user,
I want to use the app immediately without creating an account,
So that I can start building sets with zero friction.

**Acceptance Criteria:**

**Given** the app is launched for the first time
**When** the root layout mounts
**Then** root providers configured in components/providers.tsx: QueryClientProvider (with AsyncStorage persister), AuthProvider, ThemeProvider
**And** features/auth/authProvider.tsx calls supabase.auth.signInAnonymously() silently with no UI on first launch
**And** auth tokens stored via expo-secure-store adapter (never in AsyncStorage or Zustand)
**And** cold start hydration runs in parallel: Zustand from AsyncStorage, TanStack Query from AsyncStorage, Supabase auth from expo-secure-store
**And** app shell (tab bar + placeholder screens) renders immediately without blocking on hydration (NFR1)
**And** auth-dependent queries wait for auth to resolve, then fire
**And** if auth restore fails, signInAnonymously() is called as fallback
**And** a test verifies that signInAnonymously() is called on first launch and auth.uid() is available after initialization
**And** supabase.auth.onAuthStateChange() listener is set up for future auth upgrade flow

### Story 1.5: Profile Placeholder & Compliance

As a user,
I want to see that this is a utility app with proper disclaimers and basic settings,
So that I trust the app and it complies with App Store policies.

**Acceptance Criteria:**

**Given** the app is running with anonymous auth from Story 1.4
**When** the user navigates to Profile tab
**Then** a placeholder profile screen is displayed with a settings section
**And** a dark/light mode toggle is visible in settings and functional (updates Zustand theme preference, app re-renders with new theme)
**And** user's auth status is shown: "Guest account" for anonymous users
**And** a disclaimer is visible: "This app does not sell lottery tickets or facilitate gambling. It is a personal analytics and set management tool."
**And** all user-facing copy avoids gambling-suggestive language (no "win", "predict", "improve your odds")
**And** app layout uses logical properties (start/end) for RTL readiness throughout

---

## Epic 2: Build Your Set

User can build a set by tapping numbers on a 37-number grid, select a Strong Number (1-7), generate a random set via Quick Pick, clear selections, and save sets to a persistent collection. Includes variable set sizes (6/8/10/12) with combination badge.

### Story 2.1: Number Grid & Strong Number Selection

As a user,
I want to tap numbers on a grid to build my lotto set,
So that I can manually choose the numbers I believe in.

**Acceptance Criteria:**

**Given** the Build screen is displayed
**When** the user taps a number cell (1-37)
**Then** the cell fills with primary red + subtle elevation shadow (pop effect)
**And** selected cell animates with withSpring() scale to 1.05 then settles to 1.0 (P1 animation)
**And** haptic medium impact fires on selection
**And** tapping a selected cell deselects it (returns to flat, border only, spring back)
**And** grid is 7 columns, dynamic cell sizing: cellSize = (screenWidth - 2*screenPadding - 6*gap) / 7
**And** cells are perfectly round (border-radius: full, aspect-ratio: 1)
**And** numbers render in Courier font weight 600
**And** all cells have minimum 44x44pt touch targets with hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
**And** Strong Number row (1-7) displays below main grid with same cellSize, gold border when unselected, gold fill when selected
**And** accessibilityLabel on each cell: "Number 17, selected" / "Number 17"
**And** accessibilityRole="button" on all cells
**And** counter shows selection progress (e.g., "4/6")
**And** maximum selection enforced based on current set size (default 6)
**And** Strong Number limited to exactly 1 selection (1-7)
**And** Supabase migration 002 creates `sets` table with columns: id (UUID PK), user_id (FK auth.uid), numbers (int[]), strong_number (int), set_size (int default 6), is_pinned (bool default false), source (enum: manual/quick_pick/smart_pick), filter_config (jsonb nullable), created_at (timestamptz). RLS: users CRUD own sets only. Note: Zustand is source of truth until Epic 8 enables cloud sync.
**And** unit tests verify: selecting a number adds it to state, deselecting removes it, max N numbers enforced, Strong Number limited to 1-7

### Story 2.2: Variable Set Sizes & Combination Badge

As a strategist,
I want to select 8, 10, or 12 numbers for systematic play,
So that I can cover more combinations and increase my strategy coverage.

**Acceptance Criteria:**

**Given** the Build screen with the number grid
**When** the user views the set size selector
**Then** pill tabs are displayed above the grid: 6 | 8 | 10 | 12, default = 6
**And** active pill uses primary fill, inactive uses surface fill with border

**Given** the user taps a different set size (e.g., 8)
**When** the set size changes
**Then** the grid allows selecting up to the chosen number count
**And** counter updates to reflect the new size (e.g., "6/8")
**And** if user had more numbers selected than new size allows, excess selections are trimmed (most recent deselected)
**And** when set size > 6, a "Covers X combinations" badge appears below counter: 8→28, 10→210, 12→924
**And** badge disappears for standard 6-number sets
**And** Strong Number selection remains 1 number (1-7) regardless of set size

### Story 2.3: Quick Pick Generation

As a casual user,
I want to generate a random set with one tap,
So that I can play without having to choose numbers myself.

**Acceptance Criteria:**

**Given** the Build screen (empty or with selections)
**When** the user taps Quick Pick
**Then** N random numbers (matching current set size, range 1-37, no duplicates, sorted ascending) + 1 random Strong Number (1-7) are generated
**And** numbers animate onto grid with staggered timing (50ms per number) using spring physics
**And** haptic light fires per number during animation
**And** any previous selection is replaced (Quick Pick always generates fresh)
**And** Save button activates after generation
**And** Quick Pick is free and unlimited (no gating)
**And** if Reduce Motion is enabled, numbers appear instantly without stagger animation
**And** generation logic lives in features/sets/quickPick.ts as a pure function returning Result<{numbers: number[], strongNumber: number}, Error>
**And** quickPick.spec.ts verifies: generates correct count matching set size, numbers in range 1-37, no duplicates, sorted ascending, strong number in range 1-7, returns Result type

**Given** the user has never saved a set (first visit)
**When** the Build screen loads
**Then** a first-visit prompt is displayed: "Tap Quick Pick to generate your first set" with arrow/highlight toward Quick Pick button
**And** prompt dismisses after first Quick Pick tap and never shows again (tracked in Zustand UI store)

### Story 2.4: Save Set & My Sets List

As a user,
I want to save my set and see all my saved sets in a list,
So that I can build a collection of sets I care about.

**Acceptance Criteria:**

**Given** a complete set (N numbers matching set size + Strong Number selected)
**When** the user taps Save
**Then** set is saved to Zustand setStore with persist middleware (key: 'sets-storage') for instant UI update
**And** set is also inserted to Supabase `sets` table via background mutation (non-blocking). Zustand is UI source of truth; Supabase enables server-side operations (match computation, analytics).
**And** success haptic fires
**And** set source is recorded (manual or quick_pick)
**And** grid resets to empty after save

**Given** the user navigates to My Sets tab
**When** the screen loads
**Then** all saved sets are displayed using FlashList
**And** each set card shows: 4px left accent stripe (red=Quick Pick, grey=Manual), source badge text label ("Manual" / "Quick Pick"), number circles (Courier 600, round, border-radius full, aspect-ratio 1) with Strong Number in gold circle, creation date
**And** set cards have soft shadow (light mode) or border accent (dark mode), rounded corners (lg = 16px)
**And** sets ordered: pinned first, then by creation date descending
**And** sets accessible offline from Zustand persist (FR17)
**And** first-time save shows one-time Guru Pick nudge: "Want a smarter set? Try Guru Pick" (dismissible, tracked via hasSeenGuruNudge boolean in Zustand UI store, shown once ever)
**And** setStore.spec.ts verifies: addSet adds to array, removeSet removes by id, togglePin flips is_pinned, persist key is 'sets-storage'

### Story 2.5: Clear, Pin, Delete & Empty State

As a user,
I want to manage my sets — clear the grid, pin favorites, and delete sets I don't want,
So that I stay organized and my best sets are always at the top.

**Acceptance Criteria:**

**Given** the Build screen with selections
**When** the user taps Clear
**Then** all number selections and Strong Number are reset with no confirmation (easily re-selectable)
**And** set size resets to default (6)

**Given** a set card in My Sets
**When** the user long-presses a set card
**Then** context menu appears with Pin/Unpin and Delete options

**Given** Pin is selected from context menu
**When** the action completes
**Then** set moves to top of list with pin indicator (star icon)
**And** is_pinned updates in Zustand setStore
**And** haptic light confirmation

**Given** Delete is selected from context menu
**When** the confirmation bottom sheet appears
**Then** it shows "Delete? Can't be undone" with red Delete button and Cancel
**And** confirming deletes the set from Zustand setStore with haptic feedback
**And** set is also deleted from Supabase `sets` table via background mutation (non-blocking)
**And** cancelling dismisses the sheet with no action

**Given** no saved sets exist
**When** the user views My Sets tab
**Then** empty state shows friendly icon + "Tap Quick Pick to generate your first set" + CTA button
**And** CTA navigates to Build tab

---

## Epic 3: Pais Data Pipeline & Draw Results

System fetches draw results from Pais.co.il via Edge Function, validates, and stores them. User can view latest and past draw results, see current jackpot, and see pulsing placeholders when results are pending. Prize tier table included.

### Story 3.1: Pais HTML Parser & Draw Data Types

As a developer,
I want a robust parser that extracts draw results from Pais.co.il HTML,
So that the pipeline has a reliable, testable data extraction layer.

**Acceptance Criteria:**

**Given** raw HTML from Pais showMoreResults.aspx
**When** the parser processes it
**Then** lib/paisParser.ts extracts: drawNumber, date (ISO 8601), time, numbers (sorted ascending, length 6, range 1-37), strongNumber (1-7), totalPrizes
**And** parser returns Result<DrawResult[], ParseError> — never throws
**And** DrawResult interface defined in lib/types.ts with all fields typed
**And** parser handles malformed HTML gracefully (returns error result, never crashes)
**And** parser validates: numbers in range 1-37, no duplicates, exactly 6 numbers, strongNumber 1-7
**And** lib/fixtures/ contains real Pais HTML snapshots: draw3907.html, draw3906.html, malformed.html
**And** paisParser.spec.ts has fixture tests: valid HTML -> correct DrawResult, malformed -> ParseError, edge cases (empty response, partial data)
**And** tests verify parser extracts exactly the correct number of draws from multi-draw HTML responses (e.g., amount=10 returns 10 DrawResults)
**And** parser is pure TypeScript with zero Deno/Node dependencies (importable by Edge Functions)

### Story 3.2: DrawScheduleService

As a developer,
I want a single source of truth for draw timing and schedule logic,
So that all features (stale checking, draw-day mode, pipeline scheduling) use consistent timing.

**Acceptance Criteria:**

**Given** the current date/time
**When** DrawScheduleService functions are called
**Then** lib/drawSchedule.ts exports pure functions: getNextDrawTime(), isDrawDay(), isResultsWindow(), getStaleTime(), isResultStale(drawDate)
**And** draw days are Tuesday and Saturday
**And** results window is 22:00-23:30 on draw days
**And** staleTime returns milliseconds until next draw window (for TanStack Query)
**And** serverTimeOffset correction is applied (difference between device clock and last known Supabase server time)
**And** works offline without network dependency (uses device time + offset)
**And** drawSchedule.spec.ts verifies: correct next draw for all days of week, isDrawDay true on Tue/Sat only, staleTime calculations, results window boundaries, midnight boundary (23:59 Tue -> 00:01 Wed), serverTimeOffset application

### Story 3.3: Fetch Draw Results Edge Function

As a system,
I want to automatically fetch and store draw results from Pais.co.il,
So that users always have fresh results available.

**Acceptance Criteria:**

**Given** the Edge Function is triggered (cron every 15min; function checks isResultsWindow() from DrawScheduleService and exits early if not in draw window)
**When** fetchDrawResults runs during a draw window
**Then** it fetches from Pais showMoreResults.aspx?fromIndex=0&amount=1
**And** imports and uses lib/paisParser.ts to parse the response
**And** validates parsed data before storage
**And** Supabase migration 003 creates `draws` table: draw_number (int PK), date (date), time (text), numbers (int[6]), strong_number (int), total_prizes (bigint), created_at (timestamptz). RLS: public read, insert restricted to service role.
**And** inserts new draw only if draw_number doesn't already exist (idempotent)
**And** on parse failure: logs error, does not insert, does not invoke downstream functions
**And** supabase/functions/_shared/supabaseAdmin.ts provides service role client
**And** Edge Function uses minimal headers (User-Agent sufficient)
**And** on success: logs draw_number inserted. Downstream invocations (computeMatches, precomputeAnalytics, sendNotifications) will be added by their respective epics (4, 7, 10).
**And** pipeline integration test (supabase/functions/_tests/pipeline.test.ts) validates against local Supabase: new HTML -> parse -> insert draw, and malformed HTML -> pipeline halts gracefully

### Story 3.4: Historical Draw Seed

As a developer,
I want all historical draw results stored in the database,
So that analytics and future back-testing have complete data.

**Acceptance Criteria:**

**Given** the draws table exists from Story 3.3
**When** the one-time seed script runs (locally or via Edge Function invocation)
**Then** it fetches draws in batches of 100 from Pais showMoreResults.aspx (fromIndex=0, 100, 200, etc.)
**And** parses each batch with paisParser
**And** inserts all valid draws from draw 2254 onward (post-Strong Number change to 1-7)
**And** expected volume: ~1654 draws, ~17 batch requests
**And** respects rate limits (1-2 second delay between batch requests)
**And** total runtime approximately 30-40 seconds with delays
**And** logs progress and any parse failures per batch
**And** is idempotent (skips existing draw_numbers on conflict)

### Story 3.5: Results Screen — Latest & Past Draws

As a user,
I want to see the latest draw results and browse past draws,
So that I know what numbers won and can track results over time.

**Acceptance Criteria:**

**Given** the user navigates to the Results tab
**When** draw data is available
**Then** jackpot card displays at top as hero element: full-width card, 42px+ Courier bold amount, draw info (number, date)
**And** jackpot shimmer glide animation on the amount (P2 — note for future implementation)
**And** features/results/useJackpot.ts hook fetches from Pais getNextLotteryDate.ashx?type=1 (firstPrize field) with query key ['jackpot']
**And** latest draw results displayed below jackpot with winning numbers in round circles (border-radius full, Courier 600) + Strong Number in gold circle
**And** past draws displayed in scrollable FlashList, most recent first
**And** each draw card shows: draw number, date, 6 number circles (same round Courier 600 styling as set cards) + strong number gold circle, total prizes
**And** features/results/useDraws.ts hook with query keys: ['draws', 'latest'], ['draws', 'history']
**And** TanStack Query used for all data fetching with staleTime from DrawScheduleService
**And** skeleton screens shown during loading (never spinners)
**And** Supabase snake_case mapped to TypeScript camelCase at query boundary
**And** pull-to-refresh triggers refetch on both draws and jackpot
**And** results screen layout accommodates future Results Drop animation insertion point (Epic 5)
**And** resultsScreen.spec.tsx verifies: skeleton shown during loading, draw cards rendered when data available, pull-to-refresh triggers refetch

### Story 3.6: Pulsing Placeholder & Prize Tier Table

As a user,
I want to see a clear indicator when results are pending and a reference for prize tiers,
So that I know results are coming and understand the prize structure.

**Acceptance Criteria:**

**Given** it's draw day and results haven't arrived yet (isDrawDay() true and latest draw is stale per DrawScheduleService)
**When** the Results screen loads
**Then** pulsing placeholder circles are displayed: 6 grey animated circles + 1 gold animated circle + "Results coming soon" text
**And** placeholder uses Reanimated withRepeat + withTiming for pulsing animation
**And** if Reduce Motion is enabled, placeholder shows static grey circles with "Results coming soon" text (no animation)

**Given** draw results are displayed
**When** the user scrolls below results
**Then** a static prize tier reference table is available (expandable/collapsible)
**And** table shows tiers: 6+Strong, 6, 5+Strong, 5, 4+Strong, 4, 3+Strong, 3 with typical prize ranges
**And** sourced from Pais public data, clearly labeled as reference/educational

---

## Epic 4: Match Reveal Experience

After a draw, saved sets appear in pre-reveal state (shimmer). User taps to trigger the Match Reveal animation — sequential number lighting, haptics, Strong Number dramatic pause, percentile ranking. Post-reveal CTA links back to Build.

### Story 4.1: Match Engine & Percentile Lookup

As a developer,
I want a match computation engine that compares sets against draw results,
So that match data is precomputed and ready for the reveal experience.

**Acceptance Criteria:**

**Given** a saved set and a draw result
**When** the match engine processes them
**Then** lib/matchEngine.ts computes: matched_numbers (int[]), strong_matched (bool), best_match_count (int)
**And** for standard 6-number sets: direct comparison of set numbers vs draw numbers
**And** for systematic sets (8/10/12): evaluates all C(N,6) combinations, finds the best match, stores best_combination (int[6], lexicographically first on ties)
**And** returns Result<MatchResult, Error> — never throws
**And** MatchResult type defined in lib/types.ts
**And** features/reveal/percentileLookup.ts provides static hypergeometric distribution table mapping match count (0-6, with/without strong) to percentile string (hardcoded, zero computation)
**And** percentile text format: "3/6 - Better than 78% of combinations"
**And** for systematic sets: "4/6 - Best of 924 combinations - Better than 99.9%"
**And** matchEngine.spec.ts verifies: 0/6 through 6/6 matches, strong number match/miss, systematic set best combination selection, lexicographic tie-breaking, empty set edge case, all-match case, strong-only match (0 regular + strong), systematic set with 12 numbers where multiple combinations tie, Result type returned
**And** percentileLookup.spec.ts verifies: all match counts return valid percentiles
**And** match engine is pure TypeScript with zero Deno/Node dependencies (importable by Edge Functions)

### Story 4.2: Compute Matches Edge Function

As a system,
I want matches computed automatically when new draw results arrive,
So that users see precomputed match data instantly when they open the app.

**Acceptance Criteria:**

**Given** a new draw has been inserted by fetchDrawResults (Epic 3)
**When** computeMatches Edge Function is invoked
**Then** Supabase migration 004 creates `matches` table: id (UUID PK), set_id (FK sets.id), draw_number (FK draws.draw_number), matched_numbers (int[]), strong_matched (bool), best_match_count (int), best_combination (int[6] nullable), percentile (float), revealed (bool default false), created_at (timestamptz). Composite index on (set_id, draw_number). RLS: users read own matches via subquery `auth.uid() = (SELECT user_id FROM sets WHERE sets.id = matches.set_id)`.
**And** function imports lib/matchEngine.ts
**And** processes sets in batches (100 at a time) to stay within Edge Function execution time limits
**And** if more sets remain after a batch, re-invokes itself with an offset parameter
**And** computes matches for each set against the new draw
**And** batch inserts results into `matches` table
**And** is idempotent (skips if match already exists for set_id + draw_number)
**And** fetchDrawResults Edge Function (Story 3.3) is updated to invoke computeMatches on successful draw insert
**And** pipeline integration test updated: seeds a known set + known draw, verifies computed match is correct (specific matched_numbers, correct best_match_count, correct percentile)

### Story 4.3: Pre-Reveal State on Set Cards

As a user,
I want my saved sets to show a shimmer effect after a draw,
So that I know there are results waiting to be revealed.

**Acceptance Criteria:**

**Given** a draw has occurred and matches are computed
**When** the user views My Sets
**Then** sets with unrevealed matches (revealed=false) show pre-reveal state
**And** pre-reveal card: numbers replaced with "?" placeholders in grey circles, "Tap to reveal" text
**And** shimmer animation: horizontal gradient sweep (transparent -> white 10% opacity -> transparent), left to right, ~1.5s per sweep, repeating via Reanimated withRepeat + withTiming
**And** if Reduce Motion enabled: static grey card with "?" placeholders and "Tap to reveal" text (no shimmer animation)
**And** sets without pending matches display normally (revealed state or no match)
**And** features/reveal/useMatches.ts TanStack Query hook fetches matches with query key ['matches', setId] to determine card state
**And** match data includes revealed status to determine card rendering mode

### Story 4.4: Match Reveal Animation

As a user,
I want to tap my set and watch numbers light up one by one,
So that checking results feels like a ritual, not a data lookup.

**Acceptance Criteria:**

**Given** a pre-reveal set card is tapped on the My Sets screen
**When** the reveal sequence begins
**Then** reveal happens in-place on the My Sets screen. Other set cards dim to 50% opacity during active reveal.
**And** features/reveal/revealStateMachine.ts drives the sequence as a pure function state machine: hidden -> revealing -> done
**And** Step 1: card expands in-place to reveal view, all numbers shown as grey circles (~300ms choreographed transition)
**And** Step 2: numbers reveal left to right, one every ~500ms. Match = circle fills green (#22C55E) + haptic medium impact. Miss = circle stays grey + no haptic.
**And** Step 3: after 6th number, dramatic pause (~800ms silence)
**And** Step 4: Strong Number reveals. Match = gold fill (#F59E0B) + heavy haptic + subtle screen flash. Miss = grey + soft haptic.
**And** Step 5: results summary fades in (~400ms): match count + percentile from percentileLookup, displayed at heading size (24px, bold), centered, surfaceElevated background for contrast
**And** total reveal time ~6-7 seconds
**And** all timing uses withDelay + withTiming (choreographed, never spring physics)
**And** if Reduce Motion enabled: skip to final state instantly — all numbers shown as match/miss, summary visible, no sequential animation
**And** reveal sequence announces matches for screen readers: "Number 7, match!" via AccessibilityInfo.announceForAccessibility
**And** revealStateMachine.spec.ts verifies: state transitions (hidden->revealing->done), all events handled correctly, reduce motion branch returns final state immediately
**And** manual test checklist: verify 60fps during reveal on iPhone SE and Pixel 7a, verify haptics fire at correct moments, verify Reduce Motion skips animation completely

### Story 4.5: Post-Reveal State & Refine CTA

As a user,
I want to see my results and have a clear next step after revealing,
So that I'm motivated to refine my strategy.

**Acceptance Criteria:**

**Given** the reveal animation completes
**When** the results summary is displayed
**Then** revealed=true is updated in the matches record via Supabase mutation
**And** other set cards restore to full opacity
**And** set card in My Sets shows persistent revealed state: green/grey number circles + Strong Number gold/grey + match count + percentile text
**And** ranking text styled for screenshot-friendliness: heading size (24px, bold), centered, branded typography with surfaceElevated background
**And** post-reveal CTA appears below results, contextual based on set source:
  - Guru Pick source: "Refine Your Filters" (navigates to Guru Pick modal)
  - Quick Pick / Manual source: "Build a New Set" (navigates to Build tab)
**And** user can tap another unrevealed set to start a new reveal (each set reveals individually, FR35)
**And** revealed sets remain in My Sets with their match data visible permanently

---

## Epic 5: Draw Day Experience

System activates Draw Day Mode at midnight Tue/Sat. Warm gradient banner with countdown appears across all tabs. Save becomes "Lock In Before Draw." Center FAB pulses. Results Drop animation fires when results arrive.

### Story 5.1: Draw Day Mode Activation & Banner

As a user,
I want the app to feel different on draw days with a warm gradient banner and countdown,
So that I feel the excitement of an upcoming draw.

**Acceptance Criteria:**

**Given** it's Tuesday or Saturday (per DrawScheduleService.isDrawDay())
**When** the app is opened or returns to foreground
**Then** draw day state recalculates on app foreground via AppState.addEventListener('change') listener
**And** a warm gradient banner appears at the top of every tab screen (edge-to-edge, extending behind transparent status bar)
**And** gradient: linear-gradient(135deg, #DC2626 0%, #F59E0B 100%) at moderate opacity
**And** banner shows countdown updating every minute: "Draw in 14h 35m" for >1h, "Draw in 45m" for <1h, "Draw in 4m" for <5m
**And** during results window (22:00-23:30): banner text changes to "Draw happening now..."
**And** after results arrive: banner text conditional on user state — "Results are in — reveal your sets" if user has saved sets, "Results are in — check the winning numbers" if no sets
**And** next day (non-draw day): banner hidden, app returns to quiet mode
**And** banner rendered in app/(tabs)/_layout.tsx via components/drawDayBanner.tsx (cross-cutting, all tabs)
**And** status bar text adapts to light color over gradient background
**And** if Reduce Motion enabled: banner appears/disappears instantly (no entrance/exit transition)
**And** drawDayBanner consumes DrawScheduleService for all timing logic
**And** drawDayBanner.spec.tsx verifies: banner visible when isDrawDay() true, hidden when false, countdown text updates correctly, correct text for each phase (pre-draw, results window, post-results with sets, post-results without sets)

### Story 5.2: Lock In CTA & FAB Pulse

As a user,
I want the Save button to feel urgent on draw days and the Build tab to beckon me,
So that I'm motivated to lock in my sets before the draw.

**Acceptance Criteria:**

**Given** Draw Day Mode is active (isDrawDay() true)
**When** the user is on the Build screen
**Then** "Save" button text changes to "Lock In Before Draw"
**And** Lock In button uses draw day gradient (red->gold) instead of standard primary fill, matching the banner aesthetic
**And** after draw results arrive: button reverts to standard "Save" with primary fill

**Given** Draw Day Mode is active
**When** the user sees the tab bar
**Then** center Build FAB has a subtle pulse glow animation (Reanimated withRepeat, ~2s cycle)
**And** pulse uses primary color at low opacity expanding/contracting around the FAB
**And** if Reduce Motion enabled: FAB shows static glow ring instead of animated pulse
**And** pulse stops when Draw Day Mode deactivates (non-draw day)
**And** test verifies: Build screen renders "Lock In Before Draw" text when isDrawDay() true and "Save" when false

### Story 5.3: Results Drop Animation

As a user,
I want the winning numbers to animate in dramatically when results arrive,
So that the moment of results feels special and exciting.

**Acceptance Criteria:**

**Given** new draw results have arrived (fresh draw detected via TanStack Query refetch)
**When** the user is on or navigates to the Results screen
**Then** winning numbers animate in via Results Drop: ball-by-ball, one every ~400ms
**And** each number drops/bounces into position using choreographed timing (withDelay + withTiming, not spring)
**And** after all 6 numbers + Strong Number land: confetti burst — small colored particles (primary red, gold, white), bursting from center, fading out over ~1.5s, light density (not overwhelming)
**And** haptic pulse fires as each number lands (light impact)
**And** Results Drop plays only once per draw, tracked in Zustand UI store as `lastResultsDropDrawNumber`. If current draw matches stored value, show static results. Otherwise play animation and update stored value.
**And** animation inserted at the insertion point prepared in Story 3.5
**And** if Reduce Motion enabled: numbers appear instantly in final position, no drop animation, no confetti
**And** test verifies: first visit to Results after new draw triggers animation flag in Zustand, second visit shows static results (no replay)
**And** manual test checklist: verify 60fps on iPhone SE and Pixel 7a, verify confetti doesn't obscure numbers

---

## Epic 6: Guru Pick & Smart Filters

User can open Guru Pick full-screen dark modal, configure 7 filters (hot/cold, overdue, pair synergy, odd/even, high/low, sum range, prime bias), see star counter, and generate filtered sets. Includes bulk generation (20 sets) with swipe save/dismiss.

### Story 6.1: Guru Pick Modal & Filter UI

As a strategist,
I want to open a full-screen dark modal with smart filter controls,
So that configuring my strategy feels like activating superpowers.

**Acceptance Criteria:**

**Given** the user taps Guru Pick on the Build screen
**When** the modal opens
**Then** app/modal/guruPick.tsx opens as full-screen Expo Router modal (presentation: 'modal'), slides up from bottom
**And** forced dark theme (#08080E background) regardless of user's theme setting
**And** modal header shows "Guru Pick" in gradient text (purple->cyan)
**And** X button top-left to close (dismisses modal)
**And** 7 filter cards displayed with comfortable spacing, each showing display name, description, and control:
  - "Frequency Bias" / "Favor numbers drawn frequently — or those due for a comeback" / slider (cold <-> hot)
  - "Overdue Priority" / "Boost numbers that haven't appeared recently" / toggle + intensity slider
  - "Pair Synergy" / "Include number pairs that historically appear together" / toggle
  - "Balance: Odd/Even" / "Control the odd-to-even ratio in your set" / preset selector (auto/3:3/4:2)
  - "Balance: High/Low" / "Control the split between high (19-37) and low (1-18)" / preset selector (auto/3:3/4:2)
  - "Sum Zone" / "Target the statistical sweet spot for number totals" / range slider (50-200)
  - "Prime Bias" / "Favor prime numbers in your set" / toggle
**And** each filter card: off state (grey toggle), on state (purple glow + lightning emoji accent)
**And** star counter at top: "0 Improvements Applied" -> updates as filters toggle ("3 Improvements Applied")
**And** each star scales up with spring animation as filters are applied
**And** "Generate" button and "Generate 20" button at bottom
**And** filter config stored in Zustand filterStore (key: 'filter-storage')
**And** FilterConfig type defined in features/sets/types.ts: `{ frequencyBias: number | null, overduePriority: { enabled: boolean, intensity: number } | null, pairSynergy: boolean, oddEvenRatio: 'auto' | '3:3' | '4:2' | null, highLowBalance: 'auto' | '3:3' | '4:2' | null, sumRange: { min: number, max: number } | null, primeBias: boolean }`
**And** if useEntitlements reports canSmartPick=false, modal shows inline gate text: "You've used 3/3 Guru Picks this week. Unlock unlimited with Pro." with upgrade CTA. Gate logic fully implemented in Epic 9; this story wires up the UI placeholder that Epic 9 will activate.

### Story 6.2: Filter Engine & Single Generation

As a strategist,
I want to generate a set using my configured filters,
So that my numbers reflect my data-driven strategy.

**Acceptance Criteria:**

**Given** the user has toggled 1+ filters in Guru Pick modal
**When** the user taps "Generate"
**Then** features/sets/filterEngine.ts processes the filter configuration and generates a set of N numbers (matching current set size) + 1 Strong Number
**And** filter engine accepts historical draw data as input parameter (DrawResult[]), sourced from TanStack Query cache. Does NOT fetch from Supabase directly.
**And** filter engine applies each active filter as a constraint/weight on number selection:
  - Frequency Bias: weights numbers by historical appearance count
  - Overdue Priority: boosts numbers not drawn recently (with configurable intensity)
  - Pair Synergy: includes historically co-occurring pairs
  - Odd/Even Balance: enforces ratio constraint
  - High/Low Balance: enforces 1-18 / 19-37 split
  - Sum Zone: ensures sum of selected numbers falls within range
  - Prime Bias: weights prime numbers higher
**And** generation completes in <2s (NFR2)
**And** during generation: star counter pulses animation
**And** result: numbers appear in preview grid within the dark modal with staggered animation (50ms per number)
**And** user can: "Save" (exits modal, saves set with source=smart_pick + filter_config jsonb to both Zustand and Supabase) or "Regenerate" (new set with different random seed, same filters) or X (discard, close modal)
**And** saved set appears in My Sets with purple left accent stripe + "Guru" badge + star count
**And** filterEngine.ts returns Result<FilteredSet, FilterError> — never throws
**And** filterEngine.spec.ts verifies with seeded random: Frequency Bias hot=max produces sets biased toward frequent numbers, Overdue Priority includes numbers with longest absence, Odd/Even 3:3 produces exactly 3 odd + 3 even for 6-number sets, Sum Zone 100-130 produces set with sum in range, Prime Bias produces more primes than random baseline, combined filters don't deadlock (conflicting constraints produce best-effort result), generation respects set size, returns Result type

### Story 6.3: Bulk Generation & Swipe Review

As a power user,
I want to generate 20 sets at once and quickly save the ones I like,
So that I can explore many strategy variations efficiently.

**Acceptance Criteria:**

**Given** the user has configured filters in Guru Pick modal
**When** the user taps "Generate 20"
**Then** filterEngine.generateBulk(config, 20, draws) generates up to 20 unique sets using the same filter configuration, completing in <5s (NFR3)
**And** if fewer than 20 unique sets can be generated with current filters (highly restrictive), generates as many as possible and shows actual count to user (e.g., "Generated 14 unique sets")
**And** bulk review screen opens with distinct header: "Review Generated Sets" with save/dismiss instruction hint ("Swipe right to save, left to dismiss")
**And** bulk review screen uses Guru Pick dark theme to maintain modal context
**And** each set card shows: numbers in Courier 600 round circles, star count, set index (1/20)
**And** swipe right on a card = save (card slides right with green background, haptic success)
**And** swipe left on a card = dismiss (card slides left with red background, no haptic)
**And** swipe gestures use react-native-gesture-handler
**And** no confirmation on dismiss (explicit swipe intent)
**And** saved sets appear in My Sets with source=smart_pick + filter_config + purple stripe
**And** counter shows "Saved: 3 / Remaining: 17"
**And** when all cards are reviewed (saved or dismissed), returns to Guru Pick modal or Build screen
**And** if Reduce Motion enabled: cards move instantly on swipe (no slide animation)
**And** bulkReview.spec.tsx verifies: correct number of cards rendered, swipe right triggers save callback, swipe left triggers dismiss callback, counter updates correctly
**And** each save swipe checks useEntitlements().canSaveSet — if false (10/10 limit hit), swipe-right is blocked with inline gate text and upgrade CTA (fully wired by Epic 9 Story 9.3)

---

## Epic 7: Analytics Dashboard

User can view frequency heatmap, tap numbers for detail popup, see overdue numbers, odd/even distribution, sum distribution with golden zone, personal match history, and filter by time range. Precomputed server-side data.

### Story 7.1: Analytics Screen & Frequency Heatmap

As a strategist,
I want to see which numbers are hot and cold on a color-coded grid,
So that I can make data-informed decisions about my sets.

**Acceptance Criteria:**

**Given** the user navigates to the Analytics tab
**When** analytics data is loaded from precomputed analytics_cache
**Then** Supabase migration 005 creates `analytics_cache` table: id (UUID PK), stat_type (text), time_range (text), data (jsonb), computed_at (timestamptz). Unique constraint on (stat_type, time_range) for upsert idempotency. RLS: public read, write restricted to service role.
**And** frequency heatmap displays 37 circles in 7-column grid, color-coded with 5-step scale: #EF4444 (hot, most frequent) -> #F97316 -> #EAB308 -> #6366F1 -> #312E81 (cold, least frequent). Numbers with zero appearances render in grey (textMuted).
**And** numbers render in Courier 600 inside circles
**And** features/analytics/useAnalytics.ts TanStack Query hook with query key ['analytics', statType, timeRange]
**And** time range selector: pill tabs (All Time, Last Year, Last 6 Months, Last 30 Days). Active pill = primary fill.
**And** default time range: All Time
**And** free tier sees Last 30 Days and Last 6 Months. Pro sees all ranges. Pro-only tabs (All Time, Last Year) show lock indicator until Epic 9 gating is wired.
**And** skeleton screen shown during loading
**And** analyticsScreen.spec.tsx verifies: heatmap renders 37 circles, time range selector changes query parameter, skeleton shown during loading

### Story 7.2: Number Detail Popup & Overdue Widget

As a strategist,
I want to tap a number for details and see which numbers are overdue,
So that I can spot patterns and opportunities.

**Acceptance Criteria:**

**Given** the heatmap is displayed
**When** the user taps a number circle
**Then** tooltip-style card popup appears near the tapped number with arrow pointing to it
**And** popup shows: number (large), last 10 appearance dates in compact list, trend arrow (green up = appearing more frequently recently, red down = less frequently, grey neutral = stable)
**And** dismissible by tapping outside the popup

**Given** the Analytics screen
**When** the user scrolls below the heatmap
**Then** overdue/sleeping numbers widget shows top 4 most overdue numbers
**And** each shows number in Courier 600 circle + "X days since last drawn" text
**And** overdue data sourced from analytics_cache (stat_type: 'overdue')

### Story 7.3: Distribution Charts & Match History

As a strategist,
I want to see distribution patterns and my personal match performance,
So that I can understand historical trends and track my improvement.

**Acceptance Criteria:**

**Given** the Analytics screen
**When** the user scrolls to charts section
**Then** odd/even distribution chart shows historical split. Chart library decision made during implementation — evaluate victory-native or react-native-chart-kit. If no library meets quality bar, implement with custom Reanimated/SVG views for MVP.
**And** sum distribution chart with golden zone (100-130) highlighted: subtle gold background band behind the chart in the 100-130 range, labeled "Statistical sweet spot" with small info tooltip
**And** personal match history graph: line chart showing match rates over time ("Your match rate improved 8% this month")
**And** personal match history computed client-side from user's matches data (fetched via TanStack Query from matches table), not from analytics_cache (per-user data)
**And** match history section only appears if user has revealed matches (otherwise hidden)

### Story 7.4: Precompute Analytics Edge Function & Depth Gating

As a system,
I want analytics precomputed server-side after each draw,
So that the client gets fast, pre-calculated statistics.

**Acceptance Criteria:**

**Given** a new draw has been inserted by fetchDrawResults
**When** precomputeAnalytics Edge Function is invoked (chained from fetchDrawResults)
**Then** computes directly from draws table data (NOT from Pais Statistics.ashx — our data is the source of truth)
**And** recomputes analytics_cache for all stat types (frequency, overdue, odd_even, sum_distribution) across all time ranges (all_time, last_year, last_6_months, last_30_days)
**And** upserts analytics_cache rows (ON CONFLICT stat_type + time_range -> UPDATE data and computed_at) for idempotency
**And** fetchDrawResults Edge Function (Story 3.3) is updated to invoke precomputeAnalytics on successful draw insert
**And** Pro-gated analytics content (All Time, Last Year tabs) shows blur (4px) + gradient border (purple->cyan) + lock icon
**And** tapping locked content navigates to upgrade modal
**And** gating reads from useEntitlements (fully wired in Epic 9; placeholder behavior here shows lock UI)

---

## Epic 8: Cloud Sync & Auth Upgrade

Saved sets sync to cloud in background. User can upgrade from anonymous to authenticated (Google/Apple OAuth) without losing data. Profile management and settings.

### Story 8.1: Background Set Sync

As a user,
I want my sets automatically synced to the cloud,
So that my data is safe and accessible if I switch devices.

**Acceptance Criteria:**

**Given** the user has saved sets (already inserted to Supabase in Story 2.4)
**When** the app returns to foreground (AppState listener)
**Then** reconciles Zustand state with Supabase: pushes any local changes not yet synced (offline creates/deletes/pins), fetches any server-side updates (match results, revealed status)
**And** sets created offline are inserted to Supabase on next connectivity
**And** sets deleted offline are deleted from Supabase on next connectivity
**And** pin status synced: last-write-wins
**And** sync is non-blocking — UI never waits for sync to complete (NFR8)
**And** subtle inline indicator at top of My Sets list: "All sets synced" (success color, textMuted size) or "Offline — changes will sync" (textMuted color)
**And** indicator does not compete with Draw Day banner

### Story 8.2: OAuth Upgrade Flow

As a user,
I want to sign in with Google or Apple without losing my data,
So that my sets are tied to my identity across devices.

**Acceptance Criteria:**

**Given** the user is anonymous and taps "Sign In" from Profile
**When** OAuth flow completes
**Then** features/auth/signInScreen.tsx displays Google + Apple sign-in buttons
**And** supabase.auth.linkIdentity({ provider: 'google' | 'apple' }) is called
**And** same auth.uid() is preserved — all sets, matches, events stay associated (zero migration)
**And** Profile screen updates: shows user name/email instead of "Guest account"
**And** if linkIdentity fails: user stays anonymous, error message shown, no data lost
**And** integration test runs against local Supabase: creates anonymous user, inserts sets, calls linkIdentity mock, verifies sets.user_id unchanged

### Story 8.3: Profile Screen

As a user,
I want to manage my account and app settings,
So that I have control over my experience.

**Acceptance Criteria:**

**Given** the user navigates to Profile tab
**When** the screen loads
**Then** profile screen shows: auth status (Guest / signed-in user info), dark/light mode toggle (from Story 1.5), notification settings placeholder (Epic 10), app version, disclaimer
**And** if anonymous: "Sign in to sync across devices" CTA using secondary button style (surface fill, border — not primary, signing in is optional not pressured)
**And** if authenticated: email/name display, sign-out option
**And** sign-out shows warning: "Signing out will disconnect your cloud data. Your local sets will be kept but won't sync until you sign in again."
**And** sign-out clears Supabase auth session. Local Zustand sets preserved. Next launch triggers signInAnonymously() with new uid. Previous cloud data reconnects on sign-in with same account via linkIdentity.

---

## Epic 9: Pro Subscription & Gating

User can subscribe to Pro via IAP, access 7-day trial. System enforces set limits (10 free), Smart Pick limits (3/week), and analytics depth limits. Pro-gated content shows blur + gradient border + lock. Contextual upgrade prompts.

### Story 9.1: Entitlements Hook & Usage Tracking

As a system,
I want to track feature usage and determine access levels,
So that free and Pro tiers are enforced correctly.

**Acceptance Criteria:**

**Given** the user interacts with gated features
**When** useEntitlements hook is called
**Then** lib/entitlements.ts returns: { canSaveSet, canSmartPick, smartPicksRemaining, analyticsDepth, gateReason }
**And** gateReason provides contextual text: "You've used 3/3 Guru Picks this week", "10/10 sets saved", "Upgrade to Pro for full history"
**And** Supabase migration 006 creates `usage_limits` table: user_id (FK auth.uid), week_start (date), smart_picks_used (int default 0). Index on (user_id, week_start). RLS: users read/update own row.
**And** same migration 006 also creates `subscriptions` table: user_id (FK auth.uid PK), status (text: active/expired/trial), expires_at (timestamptz), platform (text: ios/android), receipt_id (text), created_at (timestamptz). RLS: users read own, write restricted to service role.
**And** Smart Pick usage tracked server-side via Supabase upsert (not gameable via reinstall)
**And** when checking smart pick availability: if no usage_limits row exists for current week, treats usage as 0 (no row needed until first use). Row created on first smart pick of the week via upsert.
**And** set count checked against Zustand store length (10 free max)
**And** analyticsDepth: free = 'last_6_months' | 'last_30_days', Pro = all ranges
**And** entitlements.spec.ts verifies: canSmartPick true when <3 used, false at 3, canSaveSet true when <10 sets, correct gateReason strings, analyticsDepth mapping
**And** integration test: insert usage_limit row with smart_picks_used=2, verify canSmartPick=true. Increment to 3, verify canSmartPick=false.

### Story 9.2: Pro Subscription via IAP

As a user,
I want to subscribe to Pro to unlock unlimited features,
So that I can use all the power tools without limits.

**Acceptance Criteria:**

**Given** the user taps an upgrade CTA or navigates to upgrade modal
**When** the upgrade modal opens (app/modal/upgrade.tsx)
**Then** modal shows Pro benefits list, pricing (monthly ₪9.90 / yearly ₪89.90), 7-day free trial option
**And** 7-day trial managed by platform IAP natively (App Store / Play Store subscription trial support). App treats trial as active Pro — no custom trial logic.
**And** purchase triggers platform IAP flow
**And** on purchase: optimistic Pro access granted immediately in Zustand
**And** supabase/functions/validateIap/index.ts validates receipt server-side within 60 seconds (NFR12)
**And** on validation success: subscription row upserted in subscriptions table
**And** if validation fails after retry: revoke Pro in Zustand, show error message
**And** handles subscription lifecycle: purchase, renewal, cancellation, restore (NFR20)

### Story 9.3: Gating UI Across Features

As a user,
I want clear visual indicators of what's Pro and easy upgrade paths,
So that I understand the value of Pro without feeling blocked.

**Acceptance Criteria:**

**Given** the user hits a free-tier limit
**When** the limit is reached
**Then** set limit: Save button disabled, "10/10 saved — Upgrade for unlimited" inline text, tap -> upgrade modal
**And** Smart Pick limit: Guru Pick modal inline gate (wired in Story 6.1) now fully active via useEntitlements: "3/3 used this week" + upgrade button
**And** bulk save limit: during bulk review (Story 6.3), useEntitlements().canSaveSet checked per swipe-right. If false: swipe blocked, inline gate text + upgrade CTA shown.
**And** Analytics depth: Pro-only time range tabs (All Time, Last Year) wired in Story 7.1 now fully active via useEntitlements. Show blur (4px) + gradient border (purple->cyan) + lock icon. Tap -> upgrade modal.
**And** 3 free Smart Picks per week renewable (weekly reset via usage_limits upsert logic from Story 9.1)
**And** all gates are inline and contextual — never full-screen popups, never dead ends, always explain why + what to do next

---

## Epic 10: Push Notifications

User receives push notifications when draw results are available. Can enable/disable in settings. Notifications respect OS permissions. Personalized: "Your set matched 3 — tap to reveal."

### Story 10.1: Notification Registration & Permissions

As a user,
I want to control whether I receive notifications,
So that I'm informed about results without being bothered.

**Acceptance Criteria:**

**Given** the user has saved their first set
**When** the save completes
**Then** a non-blocking prompt appears: "Get notified when results are in?" with Enable / Later buttons
**And** if Enable: requests notification permission via expo-notifications
**And** on permission granted: push token saved to Supabase push_tokens table
**And** Supabase migration 007 creates `push_tokens` table: id (UUID PK), user_id (FK auth.uid), token (text), platform (text: ios/android), created_at (timestamptz). Unique constraint on (user_id, token) to allow multiple devices per user. RLS: users insert/update/delete own rows.
**And** if Later: prompt dismissed. Re-prompted on next draw day (once more only, then never again).
**And** if OS permission denied: no further prompts. Profile toggle shows "Enable in Settings" with link to OS notification settings.
**And** permission state tracked in Zustand UI store
**And** Profile settings screen (Story 8.3) shows notification toggle: enabled/disabled, reflecting OS permission state
**And** toggling off in Profile: deletes push token from Supabase (stops server-side notifications)

### Story 10.2: Send Notifications Edge Function

As a system,
I want to notify users when draw results are available,
So that users return to reveal their sets.

**Acceptance Criteria:**

**Given** matches have been computed for a new draw (computeMatches completed, Epic 4)
**When** sendNotifications Edge Function is invoked
**Then** computeMatches Edge Function (Story 4.2) is updated to invoke sendNotifications on completion
**And** function queries users with unrevealed matches for the new draw who have entries in push_tokens table
**And** sends personalized push notification: "Your set matched 3 — tap to reveal" (uses best match count across all user's sets from matches table)
**And** if user has 0 matches across all sets: "Tonight's results are in — tap to reveal"
**And** notification deep-links to My Sets tab for reveal
**And** respects notification preferences (only sends to users with active push tokens)
**And** batches notifications to stay within platform rate limits (APNs / FCM)
**And** logs delivery count and any failures
**And** integration test: seed user with push token + set + match, invoke sendNotifications, verify notification payload includes correct match count and personalized text
