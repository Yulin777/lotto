---
stepsCompleted: ['step-01-document-discovery', 'step-02-prd-analysis', 'step-03-epic-coverage', 'step-04-ux-alignment', 'step-05-epic-quality', 'step-06-final-assessment']
documents:
  prd: '_bmad-output/planning-artifacts/prd.md'
  architecture: null
  epics: null
  ux: null
---

# Implementation Readiness Assessment Report

**Date:** 2026-03-21
**Project:** lotto

## Document Inventory

| Document | Status | File |
|----------|--------|------|
| PRD | Found | `_bmad-output/planning-artifacts/prd.md` |
| Architecture | Not created | — |
| Epics & Stories | Not created | — |
| UX Design | Not created | — |

## PRD Analysis

### Functional Requirements

**65 FRs across 11 capability areas:**

**Set Building & Generation (FR1-FR12):**
- FR1: User can select numbers from a grid to manually build a set (1-37 for regular numbers, 1-7 for Strong Number)
- FR2: User can configure variable set sizes (6, 8, 10, or 12 numbers) for systematic play
- FR3: System displays a "Covers X combinations" badge when user selects systematic set sizes (8/10/12)
- FR4: User can toggle Double Lotto mode on a set
- FR5: System displays a neutral factual comparison when toggling Double Lotto (entry count difference, not prize amounts)
- FR6: User can generate a random set via Quick Pick (free, unlimited)
- FR7: User can generate a filtered set via Smart Pick by configuring Pro filters (hot/cold weighting, overdue priority, pair synergy, odd/even ratio, high/low balance, sum range, prime number bias)
- FR8: User can see how many filters were applied to a generated set ("Improvements Used" counter)
- FR9: User can clear all selections and start over
- FR10: User can generate up to 20 sets in bulk via Smart Pick using a single filter configuration applied to all sets
- FR11: User can save individual sets from a bulk generation by swiping to save (right swipe)
- FR12: User can dismiss unwanted sets from bulk generation by swiping to discard (left swipe)

**Set Management (FR13-FR22):**
- FR13: User can save a set to their persistent collection
- FR14: User can view all saved sets with type indicators (Double Lotto / Regular) and number display
- FR15: User can pin/favorite sets to prioritize them at the top of My Sets
- FR16: User can delete a saved set with confirmation
- FR17: User can access saved sets while offline
- FR18: Saved sets sync to cloud in the background when connectivity is available
- FR19: System enforces set limits based on subscription tier (10 free, unlimited Pro)
- FR20: System enforces Smart Pick limits based on subscription tier (3/week free, unlimited Pro)
- FR21: System prevents saving beyond free tier set limit during bulk review and communicates upgrade path
- FR22: System guides the user when they have no saved sets (empty state)

**Draw Results & Data Pipeline (FR23-FR31):**
- FR23: System fetches draw results from Pais.co.il after each draw (Tuesday and Saturday)
- FR24: System validates fetched draw data before storing (number ranges, no duplicates, completeness)
- FR25: System stores all historical draw results (not just latest) for analytics and future back-testing
- FR26: User can view the latest draw results with winning numbers and Strong Number
- FR27: User can browse past draw results, not just the latest
- FR28: User can view current jackpot amounts (Regular + Double Lotto) on the Results screen
- FR29: System displays a pulsing placeholder when results are expected but not yet available
- FR30: System sends push notifications when new draw results are available
- FR31: Results screen includes a static Lotto prize tier reference table (educational, sourced from Pais public data)

**Match Reveal (FR32-FR36):**
- FR32: After a draw, user's saved sets appear in a pre-reveal state (greyed out / shimmering)
- FR33: User can tap a saved set to trigger the Match Reveal animation (sequential number lighting, haptic feedback per match, Strong Number revealed last with dramatic pause)
- FR34: After reveal, user sees match count and percentile ranking
- FR35: Each set is revealed individually by user tap — no auto-reveal or batch reveal
- FR36: After Match Reveal, user can navigate directly to set building with context to refine their approach

**Draw Day Experience (FR37-FR40):**
- FR37: System activates Draw Day Mode at midnight on Tuesdays and Saturdays
- FR38: During Draw Day Mode, a warm gradient countdown banner appears across all screens
- FR39: During Draw Day Mode, the save action becomes "Lock In Before Draw"
- FR40: When results arrive, winning numbers animate in via Results Drop

**Analytics (FR41-FR49):**
- FR41: User can view number frequency heatmap (1-37 grid, color-coded hot to cold)
- FR42: User can tap a number in the heatmap to see detail popup (last 10 appearances, trend arrow)
- FR43: User can view overdue/sleeping numbers widget showing days since each number was last drawn
- FR44: User can view odd/even distribution chart from historical draw data
- FR45: User can view sum distribution chart with golden zone (100-130) highlighted
- FR46: User can view personal match history graph showing match rates over time
- FR47: User can select time range for analytics data (All Time, Last Year, Last 6 Months, Last 30 Days)
- FR48: Free tier users see analytics for last 50 draws; Pro users see full history
- FR49: Analytics data derives from the same Pais pipeline data stored for draw results

**User Account & Authentication (FR50-FR53):**
- FR50: User can use the app anonymously without creating an account
- FR51: System prompts for authentication only when a feature requires it
- FR52: User can upgrade from anonymous to authenticated account without losing data
- FR53: User can manage their profile and app settings

**Subscription & Monetization (FR54-FR57):**
- FR54: User can subscribe to Pro via App Store / Play Store in-app purchase
- FR55: User can access a 7-day free trial of Pro features
- FR56: System gates Pro features with appropriate UI indicators (lock badges, rainbow/gradient borders)
- FR57: Free tier users receive weekly renewable feature samples (3 Smart Picks/week)

**Notifications (FR58-FR60):**
- FR58: User receives push notification when draw results are available
- FR59: User can enable/disable notifications in app settings
- FR60: Notifications respect OS-level permission settings

**Appearance (FR61-FR63):**
- FR61: User can switch between light and dark mode
- FR62: App appearance changes consistently across all screens when mode is switched
- FR63: App layout is architecturally ready for RTL languages (scaffolded but not translated in Phase 1)

**Store Compliance (FR64-FR65):**
- FR64: App displays a disclaimer clarifying it is a utility, not a gambling app
- FR65: All user-facing copy avoids gambling-suggestive language per App Store compliance requirements

**Total FRs: 65**

### Non-Functional Requirements

**23 NFRs across 6 categories:**

**Performance (NFR1-NFR8):**
- NFR1: True cold start to first interactive frame <3s
- NFR2: Single set generation <2s (last 4 years devices), <4s (minimum supported)
- NFR3: Bulk generation of 20 sets <5s on-device
- NFR4: Match Reveal animation 60fps, zero JS bridge crossings
- NFR5: Results Drop animation 60fps
- NFR6: Screen transitions <300ms
- NFR7: TanStack Query hydrates cached results on cold start (no spinner)
- NFR8: Local state update + UI reflects within 100ms

**Security (NFR9-NFR12):**
- NFR9: All communication HTTPS/TLS
- NFR10: Auth tokens managed exclusively by Supabase client
- NFR11: Supabase RLS enforces user data isolation
- NFR12: IAP receipts validated server-side, Pro granted optimistically

**Reliability (NFR13-NFR16):**
- NFR13: Pais pipeline failure degrades gracefully
- NFR14: App fully functional during network outages
- NFR15: No data loss on crash/force-kill
- NFR16: Draw-day mode uses device time + serverTimeOffset

**Integration (NFR17-NFR20):**
- NFR17: Pipeline poll <=15min during draw windows
- NFR18: Pipeline tolerates Pais page structure changes
- NFR19: Pipeline deployed as hot-swappable Edge Function
- NFR20: IAP handles full subscription lifecycle

**Scalability (NFR21-NFR22):**
- NFR21: Supports 10K WAU without infra changes
- NFR22: All computation on-device

**Resource Constraints (NFR23):**
- NFR23: Memory <150MB active, AsyncStorage <10MB

**Total NFRs: 23**

### Additional Requirements

**Constraints & Assumptions:**
- Pais.co.il is the sole data source; no official API exists; behind Netskope bot protection
- App Store compliance requires utility positioning — no gambling language
- Solo developer, side project, no timeline pressure
- Brownfield: existing Phase 1 codebase with 2 screens, willing to rebuild

**Technical Architecture Decisions (documented in PRD):**
- State: Zustand (client) + TanStack Query (server) + Supabase auth
- DrawScheduleService: pure function utility, single source of truth for draw timing
- Three non-overlapping storage domains: Supabase auth, Zustand persist, TanStack Query persister
- Deep linking: universal links primary, custom scheme fallback
- All animations via Reanimated UI thread worklets

### PRD Completeness Assessment

**Strengths:**
- Comprehensive FR coverage (65 FRs across 11 capability areas)
- Strong traceability: Executive Summary → Success Criteria → User Journeys → FRs
- Clear MVP scoping with explicit "NOT in MVP" list
- Measurable success criteria with specific targets and timeframes
- Risk mitigation strategy covers technical, market, and resource risks
- State management and offline architecture well-defined
- Party Mode reviews added valuable technical precision (DrawScheduleService, storage boundaries, query persistence)

**Potential Gaps Identified:**
- No architecture document yet — state management, data models, and API design need formal specification
- No UX design document — interaction flows, wireframes, and component hierarchy not specified
- No epic breakdown — FRs need decomposition into implementable stories
- Match computation logic not specified: how is percentile ranking calculated? Against what baseline?
- Pais data pipeline implementation strategy undefined: scraping vs API reverse-engineering still open
- Systematic set match logic unspecified: for C(12,6)=924 combinations, does the app find the best match across all combos or show all combo results?
- Analytics precomputation strategy not defined: will stats be computed on-device or precomputed in Supabase?
- Event tracking implementation for success metrics not specified (which analytics service?)

## Epic Coverage Validation

**Status:** No epics document exists. 0% FR coverage in implementation artifacts.

All 65 FRs require epic decomposition before implementation can begin. This is expected — epics are the next artifact after architecture.

## UX Alignment Assessment

**UX Document Status:** Not found.

**Warning:** This is a user-facing mobile app where the UX IS the product (Experience MVP). The PRD contains rich interaction descriptions (Match Reveal choreography, bulk swipe gestures, draw-day mode transitions), but these are embedded in narrative journeys and FRs, not formalized as interaction flows or wireframes.

**UX-Critical FRs requiring design specification before implementation:**
- FR11/FR12: Bulk generation swipe-to-save / swipe-to-discard — gesture mechanics, animation, visual feedback
- FR33: Match Reveal animation choreography — exact timing, easing, color transitions, haptic pattern
- FR38: Draw Day banner — gradient spec, countdown typography, screen integration across all tabs
- FR40: Results Drop animation — ball physics, confetti particle spec, landing animation
- FR42: Heatmap number tap popup — popup type (bottom sheet vs tooltip), content layout
- FR46: Personal match history graph — chart type, data points, trend visualization

**Recommendation:** Create UX specification before epic breakdown. The brainstorming session has designer specs that can be formalized into a UX document.

## Epic Quality Review

**Status:** No epics document exists. Cannot validate epic quality.

**Pre-emptive guidance for when epics are created:**
- This is a brownfield project — Epic 1 should address foundation rebuild decision (rebuild vs incremental migration from existing 2 screens)
- Pais data pipeline is a blocking dependency for Results, Match Reveal, and Analytics — should be in an early epic
- DrawScheduleService is load-bearing infrastructure — should exist before any draw-day or staleness features
- Anonymous auth must precede any cloud sync, subscription, or notification features
- Match Reveal depends on: saved sets + draw results + match computation — ensure all prerequisites are in prior epics

## Summary and Recommendations

### Overall Readiness Status

**NEEDS WORK** — PRD is solid and comprehensive. Architecture, UX, and Epics are required before implementation.

### Critical Issues Requiring Immediate Action

1. **No Architecture Document** — The PRD makes significant technical decisions (Zustand + TanStack Query, DrawScheduleService, three storage domains, Edge Function pipeline) that need formal architecture specification including data models, Supabase schema, API contracts, and component hierarchy.

2. **No UX Design Document** — This is an Experience MVP where animations, gestures, and visual choreography are the core differentiator. Implementation without UX spec will result in rework. The brainstorming session contains designer specs that should be formalized.

3. **Technical Questions — RESOLVED (updated in PRD 2026-03-21):**
   - **Percentile ranking:** Static hypergeometric distribution lookup table (hardcoded). Zero computation. RESOLVED.
   - **Systematic set match logic:** Find best match across all C(N,6) combinations, display single best result. RESOLVED.
   - **Pais data pipeline:** Technical research spike required before architecture. Three options documented. RESOLVED (approach TBD after spike).
   - **Analytics precomputation:** Server-side in Supabase, precomputed per time range. RESOLVED.
   - **Event tracking:** Supabase custom events table, leveraging built-in platform capabilities. RESOLVED.

### Recommended Next Steps

1. ~~Resolve the 5 open technical questions~~ — DONE (2026-03-21)
2. **Spike: Pais.co.il data pipeline** — reverse-engineer API endpoints, test against bot protection, determine viable fetch strategy. This de-risks the biggest technical unknown.
3. **Create Architecture Document** — data models, Supabase schema, component hierarchy, Edge Function specs, DrawScheduleService interface
4. **Create UX Design Document** — formalize interaction flows, animation specs, gesture mechanics from brainstorming designer specs
5. **Create Epic Breakdown** — decompose 65 FRs into user-value epics with stories and acceptance criteria

### Final Note

This assessment identified 5 open technical questions and 3 missing artifacts. The PRD itself is strong — 65 FRs, 23 NFRs, clear traceability, comprehensive scoping with risk mitigation. The gaps are expected at this stage: the PRD was just completed and downstream artifacts haven't been created yet. Address the open questions, then proceed to architecture and UX design in parallel.
