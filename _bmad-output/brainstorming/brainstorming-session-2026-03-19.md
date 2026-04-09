---
stepsCompleted: [1, 2]
inputDocuments: []
session_topic: 'Israeli Lotto Utility App - Full Product Vision & Design System'
session_goals: 'User engagement theory, design guidelines, screen-by-screen plans, cross-role alignment (PM/Dev/Designer)'
selected_approach: 'progressive-flow'
techniques_used: ['engagement-pillars', 'freemium-gating']
ideas_generated: ['ritual-loop', 'draw-day-ui-shift', 'near-miss-percentage', 'match-history-graph', 'set-personality', 'collection-instinct', 'social-proof-community', 'syndicate-teams', 'progressive-disclosure', 'pais-api-scraping']
context_file: ''
---

# Brainstorming Session: Israeli Lotto App

**Date:** 2026-03-19
**Facilitator:** Mary (Analyst)
**Participant:** Ivanyulin

## Session Overview

**Topic:** Full product vision for the Israeli Lotto utility app - a premium, sticky, mobile-first tool combining number strategy, ticket management, group play, results tracking, and analytics behind a freemium model.

**Goals:**
1. Establish user engagement principles and design guidelines as theoretical foundation
2. Define a comprehensive plan for each of the 6 screens
3. Create aligned plans for PM, Developer, and Designer roles
4. Establish a common design system (navigation, palette, themes, components)
5. Prioritize quality of design over existing implementation - willing to rebuild

**Key Decisions:**
- "Did I Win?" becomes a percentage/match metric (e.g., "You matched 3/6 + Strong! Top 12%")
- App is a UTILITY, not gambling - legal and positioning distinction
- Premium fintech/data-analytics aesthetic, not casino
- Freemium: Pro at ~₪9.90/mo or ₪89.90/yr

### Context Guidance

Existing Phase 1 codebase has 2 working screens (Build Set, My Sets) with 3 placeholder tabs. 6 detailed Stitch design mockups exist. Tech stack: React Native/Expo, Expo Router, Supabase, NativeWind, lucide-react-native.

### Session Setup

Progressive Flow approach selected. Starting with theoretical foundations (engagement, guidelines) before narrowing to screen-by-screen planning.

---

## Round 1: Engagement Pillars (CONFIRMED)

### Pillar 1: The Ritual Loop - CONFIRMED
- App adapts UI based on draw cycle: pre-draw, draw night, post-draw, between draws
- **Draw day UI shift:** YES - countdown becomes prominent, "Save Set" → "Lock In Before Draw"
- Draw days: Tuesday & Saturday (Israeli Lotto schedule)

### Pillar 2: Near-Miss Psychology (Ethical) - CONFIRMED
- Match percentage metric instead of binary win/lose
- **Personal Match History graph over time:** YES
- Frame as progress/learning, never "try harder"
- Show improving trends: "Your match rate improved 8% this month"

### Pillar 3: The Collection Instinct - CONFIRMED
- **Sets with personality and track records:** YES
- Named sets, tags (strategy/sentimental/quick-pick)
- Individual set performance tracking
- Active vs Retired sets, streak tracking

### Pillar 4: Social / Teams - REFINED
- **Not broad social features yet** - need users before community signals
- **Cannot track what people submit physically** - can only analyze within our app
- **Teams for common numbers:** YES - build teams, share benefits if one wins
- Syndicate = team-based, opt-in, focused on shared benefit

### Pillar 5: Progressive Disclosure - TO BE DETAILED
- Need to brainstorm: which features are Pro-only, which get a one-time try, which have weekly renewal, which are first-week-only
- Free tier must feel complete, not crippled

## Round 2: Freemium Gating Model (CONFIRMED)

### Always Free
- Full number picker (build sets)
- Save up to **10 sets**
- Check results (latest draw)
- Match percentage metric + **full match history graph** (free - Pais has this free anyway)
- Basic hot/cold numbers (whatever Pais offers publicly = free in our app)
- Join existing teams
- Host teams of **up to 2 people** (3+ requires Pro)
- Draw countdown
- All data that Pais offers free on their website = free in our app

### First-Week Trial (7 days full Pro)
- All Pro features unlocked for onboarding
- Goal: let them taste everything, feel the loss when it locks

### Weekly Renewable Freebies (re-engagement)
- 3 free Smart Picks per week
- 1 free back-test per week (1 past draw)
- 1 free bulk generate (5 sets)

### Pro Only (₪9.90/mo or ₪89.90/yr)
- Unlimited sets (beyond 10)
- Extended analytics (deeper than Pais public data)
- Back-tester (unlimited history)
- Pro filters: whitelist, blacklist, sequential limiter, avoid past winners
- Bulk generate up to 50 sets
- Unlimited Smart Picks
- Host teams of 3+ people
- Custom jackpot alerts & smart notifications
- Priority draw results push notification
- Deep historical data beyond what Pais offers publicly

### Team Hosting Limits
- Free: host teams up to 2 people
- Pro: host teams of 3+ people
- Joining any team: always free

### PIN: Data Gating
- Need to research exactly what Pais offers free on their website
- Whatever is free on Pais = free in the app
- Our proprietary analysis on top of that data = Pro candidate

---

## Data Source: Pais.co.il

- Website: https://www.pais.co.il/lotto/
- Has API calls for draw results, statistics, jackpot info
- Behind bot protection (Netskope) - needs browser-based scraping or API reverse-engineering
- **Action item:** Technical research to find and document usable API endpoints
- Use scraped data for: frequency heatmaps, overdue numbers, jackpot amounts, draw results, historical data

---

## Round 3: Design System Guidelines (CONFIRMED)

### Screen Anatomy
- **NO header bar / back button** on top-level tab screens
- Active tab in bottom bar indicates current screen
- Sub-pages (set detail, team detail) get a back button
- Reclaims ~60px per screen
- Every screen: Scrollable Content → optional Sticky CTA → Tab Bar

### Draw-Day Mode
- Activates at **midnight** on Tuesday & Saturday
- **Warm gradient banner** (red → amber) appears below status bar on all screens
- "Save Set" → "Lock In Before Draw"
- Results tab gets badge after draw time
- Post-draw: banner shifts to "Results are in! Check your match"

### Color System
| Token | Value | Usage |
|-------|-------|-------|
| primary | #DC2626 | Actions, selected states |
| primaryLight | #FEE2E2 | Badges, light backgrounds |
| strong | #F59E0B | Strong number, draw-day warmth |
| surface | #FFFFFF | Card backgrounds |
| bg | #F5F5F7 | Screen background |
| text | #1A1A2E | Primary text |
| textMuted | #9CA3AF | Helper text |
| success | #22C55E | Matches, active status |
| pro | #7C3AED | Pro badges, premium |
| teamTint | TBD (light blue?) | Shared set card background |

### Match Visualization (Hybrid - Option C)
- **Lit-up bubbles:** 6 number bubbles, matched = green fill, unmatched = grey
- **Plus ranking text:** "3/6 matched - better than 78% of combinations"
- Strong number shown separately with same treatment
- NOT a circular progress bar (too depressing at low matches)

### Team Indicators on Set Cards
- **Badge pills** below set name: `👥 Family Pool` `👥 Office Crew`
- **Shared card treatment:** Entire card gets a subtle background tint/wash
- Visually distinct from personal sets at a glance
- User can be in multiple teams, set can be shared with multiple teams

### Brand Mark
- **No logo on screens** - lives on app icon and splash screen only
- Clean, content-first approach

### Navigation (5 tabs)
| Tab | Icon | Label | Notes |
|-----|------|-------|-------|
| Home | Dices | Build | Primary set building |
| My Sets | Bookmark | My Sets | Saved sets + team shared sets |
| Results | Trophy (FAB) | Results | Countdown, draws, match reveal |
| Analytics | BarChart | Stats | Number analysis |
| Profile | User | Profile | Settings, Pro, **Teams toggle** |

### Syndicate/Teams
- Lives inside **Profile tab** as a toggle/switch section
- Not a separate tab
- Team-shared sets visible in My Sets with team indicators

### Typography Scale
| Level | Size | Weight | Usage |
|-------|------|--------|-------|
| Display | 28px | 800 | Screen titles |
| Heading | 17-20px | 700 | Section headers |
| Body | 15px | 400-600 | Content |
| Caption | 12px | 500-600 | Badges, dates |
| Number | 15-18px | 600-700 | Bubbles, stats |

---

## Round 4: Screen-by-Screen Plans

### Screen 1: Build Your Set (Home Tab)

#### PM Requirements
- Pick N numbers from 1-37 + 1 strong from 1-7
- **Variable set sizes:** 6 (standard), 8, 10, 12
  - Systematic sets: 8 = C(8,6)=28 combos, 10=210 combos, 12=924 combos
  - Show "covers X combinations" badge
- Double Lotto toggle
- **NO "Set Strength" meter** - replaced with "Improvements Used" counter
  - Colorful counter showing how many filters are active
  - Makes user feel they're making a difference
- **Quick Pick:** Pure random, zero filters, always free
- **Smart Pick:** Applies user's active filters. No filters = same as Quick Pick
- **Bulk Generate:** Runs Smart Pick N times. Available in freemium (limited) AND Pro
  - Selector: 2, 4, 8, 12, 16, 20 sets
- Draw-day mode: "Save Set" → "Lock In Before Draw"

#### Pro Filters (the real product)
- **Hot/Cold Slider:** Favor frequent (30/90 day) or rare numbers
- **Overdue Priority:** Force 1-2 "sleeping" numbers
- **Common Pairs (Synergy):** Weight historically common partners
- **Odd/Even Ratio:** Lock split (3/3, 4/2, etc.)
- **High/Low Ratio:** Balance 1-18 vs 19-37 halves
- **Sum Range Targeting:** Golden zone 100-130, reject outside
- **Prime Numbers:** Option to favor primes
- Pro features marked with **rainbow/colorful magic border**
- When free tier exhausted: **lock badge** appears, click → subscription screen

#### Designer Specs
- Number grid: responsive columns based on resolution, best practices for visibility
- Last row varies by device - handle gracefully
- **Quick Pick + Smart Pick:** Fat buttons, same row, 50/50 with gap
- **Bulk Generate:** Full width below Quick/Smart, dropdown selector (2,4,8,12,16,20)
- Pro filter buttons: rainbow gradient border when available, lock badge when exhausted
- "Improvements Used" counter: colorful, prominent, feels like leveling up

#### Developer Specs
- Stats data lives in **Supabase**, updated after each draw
- Smart Pick = weighted random applying active filters to generation
- **Bulk Generate UX:**
  - Shows all generated sets on same screen
  - **Swipe right = save** (green "Saved ✓" flash, card slides out)
  - **Swipe left = discard** (card fades out)
  - **Tap = expand** (show details/combinations)
  - Counter: "3 saved / 12 generated"
  - "Save All Remaining" button at bottom
- **Systematic sets storage:** Store the N numbers as-is in DB, compute C(N,6) combinations on the fly for match checking
- DB schema update: `numbers` array check changes from exactly 6 to 6/8/10/12

---

### Screen 2: My Saved Sets

#### PM Requirements
- List of saved sets as cards
- **Filter tabs:** All | Personal | [Team Name] | [Team Name]
- **Pinned sets** rise to top of any filter view
- Personal sets vs team-shared sets visually distinct
  - Team sets: subtle background tint + badge pills (`👥 Family Pool`)
- Match check: after each draw, all sets get matches computed server-side
- Set metadata: optional name (nullable, for future), date, type (Standard/Double), size (6/8/10/12)
- Active vs Retired sets
- Delete/archive

#### Match Reveal System (KEY FEATURE)
1. Draw happens → server computes matches for all user sets
2. User opens My Sets → unrevealed sets are **greyed out/muted** with subtle shimmer
3. **User taps a set → magic reveal animation:**
   - Card brightens from grey to full color
   - Numbers light up one-by-one (green = match, white = miss)
   - Strong number reveals last (dramatic pause)
   - Ranking text fades in: "3/6 · Better than 78%"
   - Haptic feedback on each matched number
4. Card stays revealed permanently (for that draw)
5. Unrevealed sets stay muted → creates pull to come back and reveal
6. **No "Reveal All" button** - individual tap IS the experience
- Draw-day mode: "New results! Tap to reveal" banner

#### Designer Specs
- Compact card layout (fits more on screen)
- Unrevealed state: greyed/muted card with shimmer effect
- Reveal animation: sequential number lighting, color bloom, haptic
- Filter tabs at top: horizontal scroll for multiple teams
- Pin icon on cards, pinned sets float to top
- Team-shared cards: distinct tint + team badge pills

#### Developer Specs
- Server-side match computation (Supabase edge function or DB trigger after draw import)
- For systematic sets (8/10/12): find best match across all C(N,6) combos
- Track `revealed` boolean per set per draw
- Haptic API integration (Expo Haptics)
- Animation: React Native Reanimated for the reveal sequence

---

### Screen 3: Statistics & Analytics

#### PM Requirements
- Dashboard of scrollable widget cards
- Time range selector: All Time, Last Year, Last 6 Months, Last 30 Days
- Data from Pais draw history in Supabase
- **Extensible** - room for future widgets (to be investigated)

#### Widgets
| Widget | Free/Pro | Notes |
|--------|----------|-------|
| Frequency Heatmap (1-37 grid, red=hot blue=cold) | Free | Tap number → mini-detail popup (last 10 appearances, trend arrow) if simple to implement |
| Overdue / Sleeping Numbers | Free | Days since last drawn |
| Odd vs Even (donut chart) | Free | Recent draw splits |
| Sum Distribution (bell curve) | Free | Golden zone 100-130 highlighted |
| Personal Stats (summary) | Free | Match history, best matches, improvement. Also shown in My Sets (detail) |
| Common Pairs | **Pro** | Proprietary co-occurrence analysis |
| Back-Tester | **Pro** (1 free/week) | Test set against historical draws |
| Trend Lines | **Pro** | Per-number frequency trends over time |
| *[Room for additions]* | TBD | User will investigate Pais site and competitors |

#### Designer Specs
- Heatmap: same 1-37 grid as Build Set but color-coded, not selectable
- Pro widgets: visible but **blurred/locked**, rainbow border + "Unlock with Pro" overlay
- Number tap detail: lightweight bottom sheet or tooltip, not a full screen
- Widgets should be card-based, vertically scrollable
- Personal Stats: summary card here, links to full detail in My Sets

#### Developer Specs
- Precompute stats per time range in Supabase (avoid heavy client-side computation)
- Heatmap tap detail: query individual number stats from precomputed table
- Back-tester for systematic sets: edge function for heavy computation (C(12,6) × N draws)
- Widget architecture: component-based, easy to add new widgets later
- Personal stats: shared data source between Analytics screen and My Sets screen

---

### Screen 4: Results (Center Tab)

#### PM Requirements
- **Countdown timer:** Days, Hrs, Min, Sec to next draw
- **Jackpot display:** Regular + Double Lotto prizes, estimated cash value
- **Draw results feed:** Historical draws, newest first
  - Each card: draw number, date, 6 numbers + strong, jackpot amount
  - Tap to expand for detail (future: winners per tier, prize breakdown)
- **Ticket scanner:** DEFERRED to Phase 2+ (camera + OCR complexity)
- Push notifications: "Draw in 2 hours", "Results are in!"

#### The "Results Drop" Animation (live zero-moment)
1. Countdown dissolves → "Results Are In!" text
2. Number balls drop in one-by-one, left to right, slight delay each
3. Strong number drops last with golden glow
4. Subtle confetti burst (~15-20 particles, primary + amber, 2 sec fade)
5. Haptic pulse when numbers finish landing
6. Settles into clean results card after ~3 seconds
7. Soft prompt slides up: "Tap to reveal your matches →" linking to My Sets
- **Only plays live.** If user opens later: "NEW" badge, no animation replay.

#### Post-Draw Placeholder (waiting for Pais data)
- Draw ends but results not yet available (~15-60 min API delay)
- **7 empty circles with gentle pulse animation** (heartbeat anticipation)
- Text: "The draw has happened! Waiting for official results. We'll notify you the moment they're published. Usually takes 15-30 minutes."
- App polls Supabase every 60 seconds
- If user is on screen when results arrive → auto-triggers Results Drop animation
- **No delay/error message** - same calm placeholder regardless of wait time. Push notification handles it.

#### Designer Specs
- Countdown: big clean typography, subtle second-tick animation
- Results cards: number bubbles consistent with Build Set / My Sets
- Placeholder: pulsing empty circles, warm reassuring copy
- Prompt to My Sets: subtle slide-up card, not a modal

#### Developer Specs
- Countdown: client-side timer from known draw schedule (Tue/Sat evenings Israel time)
- Results: fetched from Supabase, populated by Pais data pipeline
- Polling: 60-second interval when on placeholder state
- Push notifications via Expo Notifications
- Animation: Reanimated for ball drops, Expo Haptics for feedback
- Pipeline: Supabase edge function or cron to check Pais API post-draw

---

### Screen 5: Profile (Teams + Pro + Settings)

#### PM Requirements

**User Section (top):**
- Avatar (initial-based for now)
- Display name
- Tier badge: "Free" or "Pro"
- Member since date

**Pro Upsell Banner:**
- Gradient banner: "Unlock Pro: Maximize Your Odds"
- Tap → **bottom sheet modal** with:
  - Feature checklist (all Pro features)
  - Pricing toggle: Monthly ₪9.90 / Annual ₪89.90
  - "Start 7-Day Free Trial" CTA
  - "Then ₪X/month. Cancel anytime."
- This same subscription sheet is triggered by any Pro lock badge tap anywhere in the app

**Teams Section (toggle view inside Profile):**
- Toggle: "My Teams" view
- Team cards: name, member count, avatars, shared sets count
- "Create Team" button (free ≤2 members, Pro lock for 3+)
- Tap team → team detail (members, shared sets, invite link)
- **Team creation: multi-step wizard**
  - Step 1: Team name
  - Step 2: Invite members (share link)
  - Step 3: Assign shared sets (optional)
- **Budget Tracker: DEFERRED** (was going to be a toggle alongside Teams)

**Settings Section:**
- App Theme: Light/Dark toggle
- Play Preferences: default Regular/Double, default set size (6/8/10/12)
- Notifications: Draw results toggle, Smart predictions (Pro lock)
- Language: Hebrew/English
- Sign Out

#### Auth Strategy
- **Anonymous-first:** App works fully without sign-in for local features
- **Auth prompt on requirement only:** triggered when user tries to:
  - Sync sets to cloud
  - Join/create a team
  - Subscribe to Pro
  - Enable push notifications
- Supabase Auth with anonymous → linked account upgrade
- No auth wall, no sign-up screen on launch. Zero friction.

#### Dark Mode (Phase 1)
- All colors defined as **semantic tokens** that swap based on mode
- Light and dark values for every token in the palette
- Components reference tokens, never raw hex values
- Simple toggle in Settings, persisted to AsyncStorage
- System default detection as initial value

#### Designer Specs
- Pro banner: gradient treatment, prominent but not obnoxious
- Subscription bottom sheet: clean, Apple-style paywall
- Team wizard: 3-step flow with progress indicator
- Settings: standard iOS-style list rows with toggles
- Dark mode: define the full dark palette (dark bg, elevated surfaces, adjusted text contrast)

#### Developer Specs
- Auth: Supabase anonymous auth → email/social link upgrade
- Pro subscription: RevenueCat or Expo IAP for App Store/Play Store billing
- Team invites: shareable deep link (Expo Linking)
- Dark mode: React Context + AsyncStorage, theme provider wrapping entire app
- Color tokens: single source of truth, consumed by all components

---

## Round 5: Cross-Cutting Concerns

### Dark Mode Palette (Phase 1)
| Token | Light | Dark |
|-------|-------|------|
| bg | #F5F5F7 | #0F0F14 |
| surface | #FFFFFF | #1C1C24 |
| surfaceElevated | #FFFFFF | #262630 |
| text | #1A1A2E | #F0F0F5 |
| textSecondary | #6B7280 | #9CA3AF |
| textMuted | #9CA3AF | #6B7280 |
| border | #E5E7EB | #2D2D3A |
| primary | #DC2626 | #EF4444 |
| primaryLight | #FEE2E2 | #3B1111 |
| strong | #F59E0B | #FBBF24 |
- Will adjust on the go during implementation

### Onboarding
- **Interactive first-run (Option C):** Guided tooltips through first set build
- **DEFERRED** to later phase
- For now: drop straight into Build Set

### Notification Strategy
| Notification | When | Tier |
|-------------|------|------|
| "Draw in 2 hours" | Tue/Sat afternoon | Free |
| "Results are in! Reveal matches" | Results land | Free |
| "Weekly summary" | Sunday morning | Free |
| "Jackpot hit ₪X!" | Custom threshold | Pro |
| "Number X overdue Y draws" | Overdue milestone | Pro |

### Internationalization (i18n)
- **DEFERRED** to later phase, but design for it now
- Languages planned: **English, Hebrew, Russian, Arabic**
- Hebrew + Arabic = full RTL support needed
- **Design implication:** All text strings must be extracted, no hardcoded text
- Number grids stay LTR (universal), labels/text flip for RTL
- Keep text labels short and translatable - avoid English idioms
- Tab bar: same order in all languages (TBD on RTL mirror)
- Use i18n library from the start (even if only English at first)

---

## Round 6: Phase Roadmap (CONFIRMED)

### Phase 1: Core Loop (MVP) - Strong Basis
- Build Set screen (6 numbers only, Quick Pick only, Double Lotto toggle)
- My Sets screen (save, list, delete, pin, filter tabs)
- Results screen (countdown, results feed, post-draw placeholder with pulsing circles)
- Profile screen (user card, settings, theme toggle)
- Analytics screen (frequency heatmap, overdue numbers - free widgets only)
- Dark mode with semantic token system
- Supabase: sets storage, draw results data, basic stats
- Anonymous auth (no sign-up required)
- i18n architecture (English only, strings extracted)
- **Willing to start from scratch if needed for better foundation**

### Phase 2: The Smart Layer
- Smart Pick + all Pro filters (hot/cold, overdue, pairs, ratios, sum, primes)
- "Improvements Used" counter
- Bulk Generate with swipe-to-save UX
- Variable set sizes (8, 10, 12)
- Match Reveal animation (grey → magic color bloom, sequential number lighting, haptics)
- Post-draw match computation (server-side)
- Ranking text ("better than 78%")
- Personal stats widget
- Pro gating system (rainbow borders, lock badges, subscription sheet)
- Weekly renewable freebies tracking

### Phase 3: Social & Monetization
- Auth upgrade (email/social)
- Teams: create wizard, invite, shared sets, team indicators
- Pro subscription (RevenueCat / Expo IAP), 7-day trial
- Push notifications (full strategy)
- Results Drop animation (live zero-moment, confetti, haptics)
- Back-tester, Common Pairs, Trend Lines (Pro widgets)

### Phase 4: Polish & Growth
- Interactive onboarding tooltips
- Hebrew + RTL, Russian, Arabic
- Budget tracker
- Ticket scanner (camera + OCR)
- Advanced syndicate features
- Draw results detail expansion

---

## Session Conclusion

**Status:** Brainstorming complete. Ready for PRD handoff.
**Next step:** John (PM) creates the Product Requirements Document using this session as input.
**Key artifact:** This brainstorming session document serves as the foundation for all downstream planning.
