---
stepsCompleted: ['step-01-init', 'step-02-discovery', 'step-02b-vision', 'step-02c-executive-summary', 'step-03-success', 'step-04-journeys', 'step-05-domain', 'step-06-innovation', 'step-07-project-type', 'step-08-scoping', 'step-09-functional', 'step-10-nonfunctional', 'step-11-polish']
inputDocuments: ['_bmad-output/brainstorming/brainstorming-session-2026-03-19.md']
workflowType: 'prd'
documentCounts:
  briefs: 0
  research: 0
  brainstorming: 1
  projectDocs: 0
classification:
  projectType: mobile_app
  domain: consumer_entertainment_utility
  complexity: medium-high
  projectContext: brownfield
  framing: "Strava for lotto players - premium data-rich utility with dopamine moments"
---

# Product Requirements Document - lotto

**Author:** Ivanyulin
**Date:** 2026-03-19

## Executive Summary

Israeli Lotto is a cross-platform mobile app that transforms the Israeli lottery experience from a disposable paper-slip transaction into a personal analytics kingdom. The app targets lotto players who want to feel like strategists — building, refining, and cherishing their number sets through data-driven tools, while tracking results with moments of genuine delight.

The core user is an Israeli lotto player who has a "system" — whether it's birthday numbers, hot streak theories, or gut feelings about overdue numbers. Today, these players scribble on paper slips, check results on the clunky Pais.co.il website, and have no way to track, analyze, or improve their approach over time. Israeli Lotto gives them the tools to take their hobby seriously: a filter-powered set generator, persistent saved sets with match history, frequency analytics drawn from real Pais draw data, and a Match Reveal experience that turns result-checking from a binary disappointment into a ritual.

The app operates as a utility — it does not facilitate gambling, process payments, or sell lottery tickets. Users build and manage their sets in-app, then submit their physical tickets independently. Revenue comes from a freemium subscription model (₪9.90/month or ₪89.90/year) gating power-user features: advanced generation filters, bulk set creation, team hosting for 3+ members, extended historical analytics, and custom notifications.

### What Makes This Special

**The filter system is the product.** No Israeli lotto app offers constrained, analytics-driven set generation. Users configure filters — hot/cold number weighting, overdue priority, pair synergy, odd/even ratio locks, high/low balance, sum range targeting, prime number bias — and the generator produces sets that reflect their strategy. The "Improvements Used" counter makes their effort visible and rewarding. Each saved set is a piece of work they built, not a random throwaway.

**Result-checking becomes a ritual, not a chore.** After each draw, saved sets appear greyed out and shimmering. Users tap to trigger a magic reveal animation — numbers light up sequentially (green for match, grey for miss), strong number reveals last with a dramatic pause, haptic feedback pulses on each match, and a ranking text appears: "3/6 · Better than 78% of combinations." No "you lost" — only "here's how you did."

**Draw days reshape the entire app.** Starting at midnight on Tuesdays and Saturdays, a warm gradient countdown banner appears across all screens. The save button becomes "Lock In Before Draw." When results drop, the winning numbers animate in one by one with a subtle confetti burst. A prompt slides users to their sets for the reveal. The lotto's natural twice-weekly cycle becomes the app's engagement heartbeat.

## Project Classification

- **Type:** Cross-platform mobile app (React Native / Expo, targeting iOS and Android)
- **Domain:** Consumer entertainment/utility — analytics-driven lotto companion with engagement patterns from fantasy sports and fitness tracking
- **Complexity:** Medium-high — third-party data pipeline dependency (Pais.co.il), real-time systematic set computation (up to 924 combinations), multi-user team system, animation/haptics layer, 4-phase feature roadmap, planned i18n for 4 languages including 2 RTL
- **Context:** Brownfield — existing Phase 1 codebase with 2 working screens, willing to rebuild for stronger foundation
- **Tech Stack:** Expo SDK 55, Expo Router, Supabase (backend/DB/auth/edge functions), NativeWind, lucide-react-native, React Native Reanimated
- **Monetization:** Freemium — 7-day trial, free tier with weekly renewable feature samples, Pro subscription via App Store/Play Store IAP

## Success Criteria

### User Success

A user succeeds when the app transforms their lotto routine from a disposable transaction into a personal strategy ritual. Specific success signals:

- **Set Investment:** User saves or pins a set they built with intention — not a random throwaway. A saved set means the user felt ownership.
- **Filter Engagement:** User configures at least one generation filter (hot/cold, overdue, pair synergy, etc.) — they're building a strategy, not pressing "random."
- **Match Reveal Ritual:** User taps to reveal results on a saved set rather than checking Pais.co.il directly — the app became their result-checking home.
- **Refinement Loop:** User modifies filters or creates a new set within 24 hours of a match reveal — the "Strava loop" of checking results then improving their approach. This is the core power-user signal.
- **Draw Day Return:** User returns to the app on draw days (Tuesday/Saturday) organically — the twice-weekly heartbeat is working.
- **Pro Conversion Moment:** User hits a free-tier limit and upgrades — the value was clear enough to pay for.
- **Team Sharing:** User creates or joins a team — social proof and retention multiplier.

### Business Success

- **Weekly Active Users (WAU):** 1K WAU within 3 months of launch. WAU is the primary engagement metric — not DAU — because the app's natural usage cycle is twice-weekly around draw days. DAU would penalize healthy cyclical usage.
- **Pro Conversion:** 3-5% of WAU converting to Pro subscription. Higher than generic freemium benchmarks (2%) because these users already spend money on lotto tickets — converting them to pay for better tools should be easier.
- **Draw Day Retention:** 40%+ of WAU returning on draw days (Tuesday/Saturday). This is the heartbeat metric — if draw days don't pull users back, the engagement model isn't working.
- **Set Depth:** Average 3+ saved sets per active user. Multiple sets indicate strategy investment, not casual drive-by usage.

### Technical Success

- **Pais Data Pipeline:** Best-effort reliability. If Pais.co.il changes their structure or goes down, the app gracefully degrades — results are delayed, not broken. No crashes, no stale data shown as current.
- **On-Device Generation:** Single set generation <2s, bulk generation of 20 systematic sets <5s.
- **Save-to-Cloud Sync:** Background sync, non-blocking.
- **Animation Performance:** 60fps on the UI thread for Match Reveal and Results Drop.
- **Cold Start Time:** App launch to interactive <3s.
- **Offline Resilience:** Saved sets accessible without network, background sync on reconnect.

See [Non-Functional Requirements](#non-functional-requirements) for detailed targets, device tiers, and measurement criteria.

### Measurable Outcomes

| Metric | Target | Timeframe | Measurement |
|--------|--------|-----------|-------------|
| WAU | 1,000 | 3 months post-launch | Supabase analytics |
| Pro conversion rate | 3-5% | 3 months post-launch | IAP subscription data |
| Draw day return rate | 40%+ | Steady state | DAU on Tue/Sat vs WAU |
| Sets per user | 3+ average | Steady state | Supabase query |
| Filter usage rate | 60%+ of set creations | Steady state | Event tracking |
| Match Reveal tap rate | 80%+ of eligible sets | Per draw cycle | Event tracking |
| Refinement loop rate | 25%+ of users post-reveal | Per draw cycle | Event tracking |
| Bulk generation time | <5s for 20 sets | Always | On-device benchmark |
| Cold start time | <3s | Always | Performance monitoring |
| Animation frame rate | 60fps UI thread | Always | Reanimated profiling |
| Pais data freshness | <15min after draw | Per draw | Pipeline monitoring |

## Product Scope

See [Project Scoping & Phased Development](#project-scoping--phased-development) for the detailed MVP feature set, phase roadmap, dependencies, and risk mitigation strategy.

## User Journeys

### Journey 1: Avi the Strategist — "This Time It's Different"

Avi, 42, plays Lotto every Tuesday and Saturday. He's been playing for 8 years. He has a physical notebook where he tracks which numbers came up, circles the ones he "almost had," and crosses out numbers he's "retired." His wife thinks it's a waste of money. Avi thinks he's one adjustment away from cracking it.

**Opening Scene:** It's Monday night. Avi is at the kitchen table with his notebook, trying to decide tomorrow's numbers. He checks Pais.co.il on his phone — the site takes forever, the results page is cluttered, and he can't find the frequency data he saw last week. He writes down 7, 14, 19, 23, 31, 35 — his "core six" — but wonders if 19 is really still hot or if he's just being stubborn.

**Rising Action:** Avi downloads Israeli Lotto. He opens Build Your Set, sees the clean number grid, and taps his six numbers. They light up red. He notices the Strong Number row and picks 3. He hits Save — his first set is preserved. Then he spots "Smart Pick" with filters. Hot/Cold slider. Overdue priority. Pair synergy. Sum range. This is what he's been doing in his notebook, but the app actually has the data. He cranks hot numbers up, enables overdue priority, and generates a set. The "Improvements Used: 3" counter tells him this isn't random — it's his strategy, computed. He saves it alongside his original six.

**Climax:** Tuesday night. The draw happened. Avi opens the app. His two sets sit there, greyed out, shimmering slightly. He taps his hand-picked set first. Numbers light up one by one — 7 green, 14 grey, 19 green, 23 grey, 31 green, 35 grey. Strong number... pause... grey. "3/6 - Better than 82% of combinations." Not bad. He taps his Smart Pick set. 4 green. Four matches. "4/6 - Better than 96% of combinations." His eyes widen. The filters worked. He didn't win, but four out of six with his first filtered set. He screenshots the ranking text.

**Resolution:** Avi doesn't open his notebook on Wednesday. He opens the app. He tweaks his filters — keeps hot numbers high, adds pair synergy this time. Generates three new sets for Saturday. He now has 5 saved sets, each with a different strategy angle. He's not just playing lotto anymore — he's running experiments. When his wife asks about the notebook, he says "I upgraded."

**Requirements revealed:** Set builder with number grid, filter-powered Smart Pick, persistent saved sets, Match Reveal animation with ranking, draw-day mode, frequency data from Pais, filter configuration UI.

### Journey 2: Dana the Casual — "Wait, I Got 3?"

Dana, 28, buys a Lotto ticket maybe once a month at the kiosk. She doesn't have "numbers" — she fills in whatever feels right. She downloaded the app because a coworker showed her the Match Reveal animation.

**Opening Scene:** Dana opens Israeli Lotto for the first time. No sign-up wall — she's straight into the Build screen. She doesn't have numbers in mind, so she hits Quick Pick. Six random numbers appear, highlighted. She adds a Strong Number and saves.

**Rising Action:** She makes two more Quick Pick sets in 30 seconds. It's Tuesday — she notices the warm gradient banner: "Draw in 4 hours — Lock In Before Draw." She didn't even know today was a draw day. She taps "Lock In" and feels a small thrill — she's participating in tonight's draw.

**Climax:** Wednesday morning. Push notification: "Last night's results are in. Tap to reveal." She opens My Sets. Three greyed-out cards. She taps the first — 1/6. Second — 0/6. Third — 3/6, "Better than 78% of combinations." Three matches from a random pick! She didn't win anything, but "better than 78%" makes her feel like she was close. She wonders what would happen if she used filters instead of Quick Pick.

**Resolution:** Dana tries Smart Pick with a couple of filters. She's used one of her 3 free weekly Smart Picks. She saves it and waits for Saturday. She's now checking the app twice a week — not because she's a strategist, but because the reveal is fun and she's curious if filtered sets do better than random ones. She accidentally became a regular player.

**Requirements revealed:** Zero-friction onboarding (anonymous auth), Quick Pick, draw-day banner with countdown, push notifications for results, free-tier Smart Pick samples, Match Reveal as entertainment hook.

### Journey 3: Moshe the Team Captain — "Our Numbers, My Job"

Moshe, 38, organizes a weekly Lotto pool with 4 coworkers. Every Tuesday, he collects money from each person, fills out the slips at the kiosk, photographs them for the WhatsApp group, and checks results that night. If they win anything, he distributes it. It's fun, but the logistics are annoying — people forget to pay, argue about which numbers to play, and nobody remembers what they played two weeks ago.

**Opening Scene:** Moshe creates a team in Profile called "Office Five." He invites his 4 coworkers by sharing a link. Two join immediately (free tier covers up to 2 members). He gets a prompt: "Teams with 3+ members require Pro." He upgrades — the monthly fee is cheaper than the headache. All 4 coworkers are now in.

**Rising Action:** Moshe opens Build Your Set. He creates a set with the group's agreed numbers — the ones they've been playing for months. He saves it as a team set. It appears in everyone's My Sets with a tinted background and a team badge. He creates a second set using Smart Pick with filters — the group voted on "hot numbers + overdue priority." That set also appears for everyone, clearly marked as shared.

**Climax:** Tuesday night. Results drop. Each team member opens their own app and sees the shared sets greyed out. They tap to reveal independently — same results, but each person gets their own moment. The WhatsApp group lights up: "Did you see? 4/6 on the filtered set!" Moshe doesn't have to photograph slips or report results. The app did it.

**Resolution:** The team is hooked. They discuss filter strategies in the group chat and Moshe updates the team sets for Saturday. One coworker starts making personal sets on the side — her own private strategy. The lotto pool went from a logistical chore to a shared hobby. Moshe's admin overhead dropped to zero.

**Requirements revealed:** Team creation flow (multi-step in Profile), invite link sharing, Pro gating for 3+ members, team set visibility with tinted cards + badge, shared Match Reveal (individual tap, shared data), team management UI.

### Journey 4: The Operator — "Is the Pipeline Alive?"

It's Tuesday at 22:30. The draw just happened.

**Opening Scene:** The Pais data pipeline edge function fired on schedule. It attempted to fetch the latest draw results from Pais.co.il. The status shows "pending" — Pais hasn't published yet (typical 10-30 minute delay).

**Rising Action:** At 22:47, the pipeline picks up fresh results. It validates the data (6 numbers in range 1-37, strong number 1-7, no duplicates), stores it in Supabase, and triggers push notifications to users with saved sets. Supabase dashboard shows a spike in active connections as users open the app for reveals.

**Climax (failure scenario):** One Tuesday, Pais changes their page structure. The pipeline returns malformed data. Validation catches it — no results are stored, no notifications sent. Users see pulsing placeholder circles ("results coming soon") instead of stale or wrong data. An alert fires. The pipeline logs reveal the selector change, a fix is pushed to the edge function within an hour. Next fetch succeeds.

**Resolution:** The app never showed wrong results. Users experienced a delay, not a failure. No one lost trust. The pipeline's best-effort design absorbed the disruption without user-facing damage.

**Requirements revealed:** Supabase Edge Function for Pais data fetching, data validation layer, graceful degradation (pulsing placeholder), pipeline monitoring/alerting, push notification trigger on fresh results, operator visibility into pipeline health.

### Journey Requirements Summary

| Capability Area | Revealed By Journey |
|----------------|-------------------|
| Set Builder (number grid, Strong Number, Double Lotto) | Avi, Dana |
| Filter-powered Smart Pick generation | Avi, Dana, Moshe |
| Quick Pick (random) | Dana |
| Persistent saved sets with history | All |
| Match Reveal animation + ranking | Avi, Dana, Moshe |
| Draw Day mode (banner, countdown, Lock In CTA) | Dana |
| Push notifications (results available) | Dana, Operator |
| Pais data pipeline (Edge Function, validation, graceful degradation) | Operator |
| Anonymous-first auth (no sign-up wall) | Dana |
| Team creation + invite flow | Moshe |
| Pro gating (3+ team members, unlimited sets, filters) | Moshe, Avi |
| Team sets (tinted cards, badge, shared visibility) | Moshe |
| Frequency analytics from Pais historical data | Avi |
| Pipeline monitoring + alerting | Operator |
| Offline set access + background sync | Avi (implicit) |

## Domain-Specific Requirements

### App Store Compliance

Israeli Lotto is a utility/analytics app, not a gambling app. It does not sell tickets, process payments, or facilitate wagering. Store listing and in-app language must consistently reflect this positioning to avoid policy flags:

- **Prohibited language in store listing and UI:** "win," "predict," "improve your odds," "winning strategy," "beat the lottery"
- **Required language:** "track," "analyze," "manage," "historical data," "personal analytics"
- **In-app disclaimer:** "This app does not sell lottery tickets or facilitate gambling. It is a personal analytics and set management tool."
- **Age rating:** Target 12+ (not 17+). Avoid any framing that could trigger gambling classification.
- **Risk:** Apple App Store section 5.3.3 (Games, Gambling, Lotteries) is the primary gate. Google Play gambling policy is secondary. Both require clear utility positioning at review time.

## Mobile App Specific Requirements

### Platform & Runtime

- Cross-platform: iOS + Android via Expo SDK 55 / React Native
- Navigation: Expo Router (file-based routing)
- Minimum OS targets: iOS 15+, Android API 28+ (Android 9)
- No web target for MVP (mobile-only)

### Device Permissions

- **Notifications:** Push via Expo Notifications for draw results alerts
- **Haptics:** `expo-haptics` for Match Reveal feedback (pulse per match, dramatic pause on Strong Number)
- **Network:** Background sync for set save/cloud persistence
- **No camera, biometrics, location, or contacts required for MVP**

### Offline Mode

- Saved sets stored locally via Zustand persist middleware + AsyncStorage
- Set creation and editing fully functional offline
- Background sync to Supabase when connectivity returns
- Draw results cached via TanStack Query with `@tanstack/query-async-storage-persister` for instant cold-start hydration. Results marked stale only after next scheduled draw time (Tue/Sat) as determined by `DrawScheduleService` — not real-time. Show pulsing placeholder only when stale and no network available.
- Conflict resolution: offline sets timestamped, eligible for draws occurring after save time

### State Management

- **Client state:** Zustand — app UI state, filter configurations, draw-day mode toggle, navigation state. Persist middleware with AsyncStorage for offline access. Does NOT store auth tokens.
- **Server state:** TanStack Query + Supabase — draw results, saved sets cloud sync, analytics data, team data. `staleTime` aligned to draw schedule via `DrawScheduleService`. Query client persisted to AsyncStorage via `@tanstack/query-async-storage-persister` for <3s cold start.
- **Authentication:** `supabase.auth.onAuthStateChange()` listener — drives anonymous-to-authenticated upgrade flow, Pro subscription status, team membership. Auth token storage managed exclusively by Supabase client's own AsyncStorage instance. Clean boundary: Supabase owns auth, Zustand owns app state.
- **Draw Schedule Service:** Pure function utility module (not a hook) — single source of truth for "when is the next draw?", "are we in draw-day mode?", "is this result stale?" All other systems (TanStack staleTime, draw-day banner, notifications) query this service. If Pais changes their draw schedule (holiday specials, etc.), one update propagates everywhere. Independently testable without React tree.

### Push Notification Strategy

- **Results available:** Triggered by Pais pipeline Edge Function after successful data fetch and validation
- **Draw day reminder:** Optional, configurable (default: 2 hours before draw)
- **Streak notifications:** "You've checked 4 draws in a row" — engagement reinforcement
- **Pro expiry:** Subscription renewal reminders
- All notifications respect OS-level permission and user in-app toggle

### Deep Linking

- **Primary:** Universal links (`https://israelilotto.app/invite/{code}`) via Expo Router + `expo-linking` config. Handles the full flow: link tap -> app opens (or App Store if not installed) -> deep link fires on first open.
- **Fallback:** Custom URL scheme (`israelilotto://team/invite/{code}`) as backup for direct app-to-app scenarios.
- Universal links for iOS, App Links for Android.

### Implementation Considerations

- Animations: React Native Reanimated worklets on UI thread — no JS bridge during Match Reveal or Results Drop
- Storage: Supabase client manages auth via its own AsyncStorage instance. Zustand persist manages app state via separate AsyncStorage keys. TanStack Query persister manages server cache. Three non-overlapping storage domains.
- Bundle size: Target <25MB initial download. Watch `react-native-reanimated` (~2MB). Flag `expo-av` if sound effects added to Match Reveal later — evaluate bundle impact before including.
- Event tracking: Supabase custom events table — leverage Supabase's built-in analytics capabilities for success metrics (filter usage rate, reveal tap rate, refinement loop rate, draw-day return). No external analytics service needed.
- Skip: desktop features, CLI commands, web-specific SEO

### Pais Data Pipeline Strategy

The Pais.co.il data pipeline is the #1 technical risk. A technical research spike is required before architecture to determine the viable fetch approach:

- **Option A:** Reverse-engineer Pais.co.il API endpoints (preferred — cleaner, more stable)
- **Option B:** Server-side headless browser scraping via Supabase Edge Function
- **Option C:** Hybrid — API for results, scrape for statistics not available via API

Spike must determine: available endpoints, authentication requirements, bot protection bypass feasibility, data format, and update frequency. Results feed directly into architecture document.

## Project Scoping & Phased Development

### MVP Strategy & Philosophy

**MVP Approach:** Experience MVP — the product wins or loses on how it feels, not how many features it has. Every feature that ships must work beautifully. A polished 4-screen app with killer Match Reveal beats a 5-screen app with janky animations.

**Resource:** Solo developer, side project. No timeline pressure. Quality over speed. Each phase should feel complete and enjoyable to use before moving to the next.

### MVP Feature Set (Phase 1)

**Core User Journeys Supported:**
- Avi the Strategist (full journey — build, filter, save, reveal, refine)
- Dana the Casual (full journey — Quick Pick, draw day, reveal, curiosity loop)
- Operator pipeline (data fetch, validation, graceful degradation)

**Must-Have Capabilities:**

| Capability | Why MVP | Journey |
|-----------|---------|---------|
| Build Your Set (number grid, Strong Number, Double Lotto, variable sizes) | Core interaction — this IS the app | Avi, Dana |
| Quick Pick (random generation) | Zero-friction entry for casuals | Dana |
| Smart Pick with Pro filters | The differentiator. Without this, it's just a number picker | Avi |
| Bulk Set Creation (generate 20, browse, swipe-to-save) | Power users want volume. On-device only — no cloud compute | Avi |
| My Sets (persistent, cloud-synced) | Sets are the user's investment. No persistence = no retention | All |
| Match Reveal (animation, haptics, ranking) | The engagement ritual. This is what makes people come back | Avi, Dana |
| Results screen (latest draw, Results Drop animation) | Users need to see what won | All |
| Draw Day Mode (banner, countdown, Lock In CTA) | The engagement heartbeat. Twice-weekly pull | Dana |
| Analytics (number frequency charts, hot/cold, basic stats) | Strategists need data to believe their filters matter | Avi |
| Profile (settings, anonymous auth, Pro subscription) | Account management, monetization gate | All |
| Pais data pipeline (Edge Function, validation, placeholder) | No data = no app | Operator |
| Push notifications (results available) | Pulls users back post-draw | Dana |
| Dark mode with semantic tokens | Design quality signal, user preference | All |
| Freemium gating (10 sets, 3 Smart Picks/week) | Revenue model validation | Avi |

**Explicitly NOT in MVP:**
- Teams (Phase 2) — adds invite flow, shared sets, deep linking, Pro gating complexity
- Back-testing (Phase 2) — compelling but not essential for core loop
- Custom notifications (Phase 2) — default alerts sufficient for MVP
- i18n (Phase 2) — English only for MVP, architecture RTL-ready
- Onboarding tooltips (Phase 2) — app should be intuitive without them
- Ticket scanner, budget tracker, social, AI assistant, widget, web companion (Phase 3-4)

### Post-MVP Features

**Phase 2 — Growth & Retention:**
- Teams (create/join, shared sets, invite links, Pro gating for 3+ members)
- Back-testing ("If you'd played this set for the last year...")
- Advanced analytics (pair correlation, overdue tracking, personal hit rate trends)
- Custom notification schedules
- i18n: Hebrew, Russian, Arabic (RTL)
- Onboarding tooltips

**Phase 3 — Platform:**
- Cloud-offloaded bulk computation (for larger systematic sets or heavier filter chains, if device benchmarks prove insufficient)
- Ticket scanner (OCR)
- Budget tracker
- Social features (leaderboards, shared collections)
- AI strategy assistant
- Home screen widget
- Web companion dashboard

**Phase Dependencies:**
- Phase 2 Teams requires deep linking infrastructure (universal links) — scaffold in Phase 1 Expo Router config but don't implement invite flow
- Phase 2 i18n requires RTL-ready layout architecture — use Expo's I18nManager and NativeWind's RTL utilities from Phase 1, but don't translate
- Phase 2 Back-testing requires historical draw data in Supabase — Phase 1 pipeline should store all fetched draws, not just latest
- Phase 1 bulk generation is fully on-device. Cloud-offloaded computation deferred to Phase 3 if device benchmarks prove insufficient.

### Risk Mitigation Strategy

**Technical Risks:**
- **Pais.co.il scraping fragility:** Netskope bot protection, no official API. Mitigation: Best-effort pipeline with validation + graceful degradation. Explore multiple fetch strategies (server-side render scrape, API endpoint reverse-engineering). Pipeline is an Edge Function — hot-swappable without app update.
- **C(12,6) = 924 combinations computation:** Mitigation: On-device only, benchmark early. If slow on low-end Android, cap systematic size at 10 for free tier.
- **Animation performance on low-end devices:** Mitigation: All animations via Reanimated UI thread worklets. Test on oldest supported device early. Reduce particle count / haptic events if needed — degrade gracefully, never drop frames.

**Market Risks:**
- **App Store rejection as gambling app:** Mitigation: Utility positioning in all copy, disclaimers, 12+ age rating. Prepare alternative descriptions for resubmission.
- **Users don't value filters (core hypothesis):** Mitigation: Free weekly Smart Pick samples let casuals discover filter value. Track filter usage rate — if <20% after 1 month, the hypothesis needs revisiting.

**Resource Risks:**
- **Solo dev, side project burnout:** Mitigation: No timeline. Ship phases when they're ready. Each phase is a complete, usable product — not a broken half-build. Celebrate each phase ship.
- **Scope creep within phases:** Mitigation: This PRD defines phase boundaries. If a feature isn't listed in Phase 1, it doesn't go in Phase 1.

## Functional Requirements

### Set Building & Generation

- **FR1:** User can select numbers from a grid to manually build a set (1-37 for regular numbers, 1-7 for Strong Number)
- **FR2:** User can configure variable set sizes (6, 8, 10, or 12 numbers) for systematic play
- **FR3:** System displays a "Covers X combinations" badge when user selects systematic set sizes (8/10/12)
- **FR4:** User can toggle Double Lotto mode on a set
- **FR5:** System displays a neutral factual comparison when toggling Double Lotto (entry count difference, not prize amounts)
- **FR6:** User can generate a random set via Quick Pick (free, unlimited)
- **FR7:** User can generate a filtered set via Smart Pick by configuring Pro filters (hot/cold weighting, overdue priority, pair synergy, odd/even ratio, high/low balance, sum range, prime number bias)
- **FR8:** User can see how many filters were applied to a generated set ("Improvements Used" counter)
- **FR9:** User can clear all selections and start over
- **FR10:** User can generate up to 20 sets in bulk via Smart Pick using a single filter configuration applied to all sets
- **FR11:** User can save individual sets from a bulk generation by swiping to save (right swipe)
- **FR12:** User can dismiss unwanted sets from bulk generation by swiping to discard (left swipe)

### Set Management

- **FR13:** User can save a set to their persistent collection
- **FR14:** User can view all saved sets with type indicators (Double Lotto / Regular) and number display
- **FR15:** User can pin/favorite sets to prioritize them at the top of My Sets
- **FR16:** User can delete a saved set with confirmation
- **FR17:** User can access saved sets while offline
- **FR18:** Saved sets sync to cloud in the background when connectivity is available
- **FR19:** System enforces set limits based on subscription tier (10 free, unlimited Pro)
- **FR20:** System enforces Smart Pick limits based on subscription tier (3/week free, unlimited Pro)
- **FR21:** System prevents saving beyond free tier set limit during bulk review and communicates upgrade path
- **FR22:** System guides the user when they have no saved sets (empty state)

### Draw Results & Data Pipeline

- **FR23:** System fetches draw results from Pais.co.il after each draw (Tuesday and Saturday)
- **FR24:** System validates fetched draw data before storing (number ranges, no duplicates, completeness)
- **FR25:** System stores all historical draw results (not just latest) for analytics and future back-testing
- **FR26:** User can view the latest draw results with winning numbers and Strong Number
- **FR27:** User can browse past draw results, not just the latest
- **FR28:** User can view current jackpot amounts (Regular + Double Lotto) on the Results screen
- **FR29:** System displays a pulsing placeholder when results are expected but not yet available
- **FR30:** System sends push notifications when new draw results are available
- **FR31:** Results screen includes a static Lotto prize tier reference table (educational, sourced from Pais public data)

### Match Reveal

- **FR32:** After a draw, user's saved sets appear in a pre-reveal state (greyed out / shimmering)
- **FR33:** User can tap a saved set to trigger the Match Reveal animation (sequential number lighting, haptic feedback per match, Strong Number revealed last with dramatic pause)
- **FR34:** After reveal, user sees match count and percentile ranking. Percentile derived from a static hypergeometric distribution lookup table (hardcoded, zero computation). For systematic sets (8/10/12), system finds the best match across all C(N,6) combinations and displays that result ("4/6 - Best of 924 combinations - Better than 99.9%")
- **FR35:** Each set is revealed individually by user tap — no auto-reveal or batch reveal
- **FR36:** After Match Reveal, user can navigate directly to set building with context to refine their approach

### Draw Day Experience

- **FR37:** System activates Draw Day Mode at midnight on Tuesdays and Saturdays
- **FR38:** During Draw Day Mode, a warm gradient countdown banner appears across all screens
- **FR39:** During Draw Day Mode, the save action becomes "Lock In Before Draw"
- **FR40:** When results arrive, winning numbers animate in via Results Drop (ball-by-ball animation with confetti and haptic pulse)

### Analytics

- **FR41:** User can view number frequency heatmap (1-37 grid, color-coded hot to cold)
- **FR42:** User can tap a number in the heatmap to see detail popup (last 10 appearances, trend arrow)
- **FR43:** User can view overdue/sleeping numbers widget showing days since each number was last drawn
- **FR44:** User can view odd/even distribution chart from historical draw data
- **FR45:** User can view sum distribution chart with golden zone (100-130) highlighted
- **FR46:** User can view personal match history graph showing match rates over time ("Your match rate improved 8% this month")
- **FR47:** User can select time range for analytics data (All Time, Last Year, Last 6 Months, Last 30 Days)
- **FR48:** Free tier users see analytics for last 50 draws; Pro users see full history
- **FR49:** Analytics data derives from the same Pais pipeline data stored for draw results. All analytics stats precomputed server-side in Supabase per time range — client fetches precomputed results, no heavy on-device computation for analytics.

### User Account & Authentication

- **FR50:** User can use the app anonymously without creating an account
- **FR51:** System prompts for authentication only when a feature requires it (cloud sync, Pro subscription, teams)
- **FR52:** User can upgrade from anonymous to authenticated account without losing data
- **FR53:** User can manage their profile and app settings

### Subscription & Monetization

- **FR54:** User can subscribe to Pro via App Store / Play Store in-app purchase
- **FR55:** User can access a 7-day free trial of Pro features
- **FR56:** System gates Pro features with appropriate UI indicators (lock badges, rainbow/gradient borders)
- **FR57:** Free tier users receive weekly renewable feature samples (3 Smart Picks/week)

### Notifications

- **FR58:** User receives push notification when draw results are available
- **FR59:** User can enable/disable notifications in app settings
- **FR60:** Notifications respect OS-level permission settings

### Appearance

- **FR61:** User can switch between light and dark mode
- **FR62:** App appearance changes consistently across all screens when mode is switched
- **FR63:** App layout is architecturally ready for RTL languages (scaffolded but not translated in Phase 1)

### Store Compliance

- **FR64:** App displays a disclaimer clarifying it is a utility, not a gambling app
- **FR65:** All user-facing copy avoids gambling-suggestive language per App Store compliance requirements

## Non-Functional Requirements

### Performance

- **NFR1:** True cold start (process not in memory) to first interactive frame completes in <3 seconds on target devices
- **NFR2:** Single set generation (any size, any filter combination) completes in <2 seconds on devices from the last 4 years; <4 seconds on minimum supported devices (Android API 28)
- **NFR3:** Bulk generation of 20 sets completes in <5 seconds on-device
- **NFR4:** Match Reveal animation runs at 60fps on UI thread with zero JS bridge crossings during the sequence
- **NFR5:** Results Drop animation runs at 60fps on UI thread
- **NFR6:** Screen transitions and tab switching complete in <300ms
- **NFR7:** TanStack Query hydrates cached draw results from AsyncStorage on cold start — no loading spinner for previously fetched data
- **NFR8:** Local Zustand state update + UI reflects saved set within 100ms of user action; cloud sync is non-blocking background operation

### Security

- **NFR9:** All network communication uses HTTPS/TLS
- **NFR10:** Auth tokens managed exclusively by Supabase client — never stored in plain text, Zustand, or application logs
- **NFR11:** Supabase Row Level Security (RLS) enforces that users can only access their own sets and profile data
- **NFR12:** IAP receipts validated server-side via Supabase Edge Function. Pro access granted optimistically on purchase, validated server-side within 60 seconds. Revoke only if validation fails after retry.

### Reliability

- **NFR13:** Pais pipeline failure does not crash the app or display incorrect data — graceful degradation to placeholder state
- **NFR14:** App remains fully functional for set building, management, and offline viewing during network outages
- **NFR15:** No data loss on app crash or force-kill — Zustand persist and TanStack Query persister ensure state survives
- **NFR16:** Draw-day mode activates reliably using device time with a stored serverTimeOffset correction (difference between device clock and last known Supabase server time). Self-corrects on next sync. Works offline without network dependency.

### Integration

- **NFR17:** Pais data pipeline poll interval <=15 minutes during expected result windows (22:00-23:30 on draw days); relaxed interval outside draw windows
- **NFR18:** Pipeline tolerates Pais.co.il page structure changes without crashing — validation rejects malformed data, alerts operator
- **NFR19:** Pipeline is deployed as a Supabase Edge Function — hot-swappable without app update or store review
- **NFR20:** App Store / Play Store IAP integration handles all subscription lifecycle events (purchase, renewal, cancellation, restore)

### Scalability

- **NFR21:** Architecture supports growth to 10K WAU without infrastructure changes (Supabase handles this natively)
- **NFR22:** All computation-heavy operations (set generation, combination calculation, filter application) run on-device — server load scales with data sync, not with computation

### Resource Constraints

- **NFR23:** App memory footprint stays under 150MB active; AsyncStorage total under 10MB. Historical draw data uses cache eviction for draws older than analytics window rather than unlimited accumulation.

## Design Reference: Dark Mode Palette

Recommended color token pairs for implementation. Subject to adjustment during development.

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
| success | #22C55E | — |
| pro | #7C3AED | — |
| teamTint | TBD (light blue) | TBD |
