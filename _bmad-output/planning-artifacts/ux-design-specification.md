---
stepsCompleted: ['step-01-init', 'step-02-discovery', 'step-03-core-experience', 'step-04-emotional-response', 'step-05-inspiration', 'step-06-design-system', 'step-07-defining-experience', 'step-08-visual-foundation', 'step-09-design-directions', 'step-10-user-journeys', 'step-11-component-strategy', 'step-12-ux-patterns', 'step-13-responsive-accessibility', 'step-14-complete']
inputDocuments: ['_bmad-output/planning-artifacts/prd.md', '_bmad-output/planning-artifacts/architecture.md', '_bmad-output/planning-artifacts/pais-api-spike.md', '_bmad-output/brainstorming/brainstorming-session-2026-03-19.md']
---

# UX Design Specification lotto

**Author:** Ivanyulin
**Date:** 2026-03-21

---

## Executive Summary

### Project Vision

Israeli Lotto is an Experience MVP mobile app that transforms the Israeli lottery from a disposable paper-slip transaction into a personal analytics ritual. Positioned as a premium utility (not gambling), it wins on *feel* — every interaction is intentional, rewarding, and beautifully crafted. The core emotional arc: build with intention -> anticipate on draw day -> reveal with delight -> refine your approach.

The app inherits the official Israeli Lotto brand colors (primary red #DC2626) for authenticity and trust, while elevating the experience with a dark-mode-first, premium fintech aesthetic.

### Target Users

**Avi the Strategist (primary):** Mid-30s to 50s, plays regularly, has a "system" in a notebook. Wants to feel like a data-driven genius. Filters should feel like unlocking forbidden knowledge — guru-level superpowers that reward expertise. The app validates his belief that strategy matters. May wear reading glasses — touch targets must accommodate.

**Dana the Casual (secondary):** 20s-30s, plays occasionally, no strategy. Downloaded because the reveal animation looked fun. Must never feel overwhelmed — Quick Pick gets her in instantly. Draw Day pulls her back twice a week. She accidentally becomes a regular because the reveal ritual is addictive.

**The Lapsed Player (re-engagement):** Downloaded, saved 1-2 sets, stopped opening the app. The push notification is the entire UX for this user — personalized "your set matched 3 tonight" creates curiosity. Notification content design is a critical re-engagement surface.

### Key Design Challenges

#### Layout Constraints

1. **Build screen: above-the-fold completeness.** The number grid (1-37), strong number row (1-7), and generate buttons (Quick Pick / Guru Pick) must all be visible without scrolling on standard font sizes. This is the complete experience for casuals. Guru Pick opens a full-screen modal route (`app/modal/guruPick.tsx`) for the filter experience — a dedicated space that reinforces the "entering a different mode" fantasy, using Expo Router's existing modal support (no extra dependencies).

2. **Touch ergonomics on the number grid.** The 37-number grid is the most-tapped surface in the app. Each cell needs minimum 44x44pt touch targets. Must be comfortable for Avi with reading glasses, not just young eyes. Grid layout must balance density (all numbers visible) with tap accuracy.

#### Emotional Design

3. **The losing experience (emotional floor).** Most draws, most users match 0-2 numbers. The reveal must ensure 0/6 doesn't feel like punishment. No "near miss" language (misleading for Lotto — numbers have no proximity relationship). Instead: honest percentile ("Better than 4% of combinations"), historical trend framing ("0/6 this draw - 2/6 average over 5 draws"), and keeping the animation beautiful regardless of outcome. The *ritual* is rewarding even when the *result* isn't.

4. **Animation as product differentiator.** Match Reveal, Results Drop, and draw-day transitions are the reason users return. 60fps, haptic-synchronized, emotionally choreographed. If these feel janky, the product fails.

5. **First-launch experience (the critical 30 seconds).** Concrete flow for Dana's first visit:
   1. App opens -> Build screen, empty number grid
   2. Friendly prompt draws attention to Quick Pick: "Tap to generate your first set"
   3. Dana taps Quick Pick -> numbers animate onto the grid -> satisfying haptic
   4. Save button glows -> "Save to My Sets"
   5. Done. She has a set. Total time: ~5 seconds.

   No onboarding carousel, no tutorial, no feature explanation. Just: generate -> save -> you're a lotto player now. She discovers Guru Pick, Analytics, and Draw Day naturally on return visits.

#### Product UX

6. **Freemium gating without friction.** Pro features must feel aspirational, not annoying. Lock badges and gradient borders signal "premium" without blocking the core loop. 3 free Smart Picks/week let casuals taste the power.

7. **Making numbers feel alive.** A grid of 37 numbers is inherently dry. The heatmap, overdue indicators, and filter visualizations must transform static numbers into a living data landscape that rewards exploration.

### UX Principles

These guide every design decision throughout the spec:

1. **The reveal ritual must feel rewarding regardless of outcome.** Beautiful animation, graceful haptics, and honest framing make every reveal worth tapping — even 0/6.

2. **Filters are superpowers, not configuration.** Guru Pick is a power fantasy. Dark-themed full-screen modal, glowing accents, each filter activation feels like powering up. The "Improvements Used" star counter is a power level badge. The modal creates a clear mode shift — you've entered the lab.

3. **Draw Day transforms the entire app.** Tuesdays and Saturdays bring a warm gradient banner, "Lock In" CTA, countdown energy. Not a feature — an atmospheric state change that makes the app feel alive and time-aware. The center Results FAB pulses, pulling users in.

4. **The reveal screen is designed to look great as a screenshot.** When users naturally screenshot their "4/6 - Better than 96%" result and share on WhatsApp, the screen itself is the marketing. No dedicated share-card component needed in Phase 1 — just make the reveal screen beautiful and branded. Dedicated shareable cards evaluated for Phase 2.

5. **Notifications create curiosity, not noise.** Personalized: "Your set matched 3 tonight — tap to reveal" not "Draw results are in." The notification is the primary UX for lapsed users.

6. **The center FAB is the heartbeat.** The 5-tab layout with an oversized center Results button is the focal point. On draw days it glows. After draws it beckons. It's the app's pulse.

### Scope Simplification: Double Lotto Deferred

Double Lotto (Extra draw) is deferred to Phase 2. Phase 1 covers the regular Lotto draw only — one draw, one match computation, one reveal sequence per set. This simplifies the Build screen (no toggle), Results screen (one set of winning numbers), match computation (one draw to check), and set cards (no DL badge). Revisit if users request it.

**Action item:** Update architecture doc and PRD to remove Double Lotto from Phase 1 — drop `draws_extra` table, `is_double` column from `sets`, FR4/FR5, and Double Lotto jackpot from FR28. Ensure implementing agents don't build deferred features.

## Core User Experience

### Defining Experience

The app has one defining interaction: **the Match Reveal tap.** Everything in the product exists to make that moment more meaningful:

- **Build** gives users ownership of their numbers (manual selection or Guru Pick filters)
- **Save** creates commitment ("these are MY numbers")
- **Draw Day** builds anticipation ("tonight we find out")
- **Notification** creates urgency ("your set matched 3 — tap to reveal")
- **Reveal** delivers the payoff (sequential lighting, haptics, ranking)
- **Refine** closes the loop ("let me adjust my filters for next time")

The reveal is not a data lookup — it's a ritual. The app's success is measured by how many users tap to reveal rather than checking results on Pais.co.il directly.

### Platform Strategy

- **Mobile-first, mobile-only (Phase 1):** iOS + Android via Expo. No web, no desktop.
- **Touch-optimized:** Every primary action is a tap or swipe. No text input required for core flows (number selection is grid taps, not keyboard entry).
- **Offline-capable:** Sets are locally persisted. User can build and browse offline. Results and analytics require connectivity.
- **Device capabilities leveraged:** Haptics (reveal feedback), push notifications (draw results), secure storage (auth tokens).
- **5-tab navigation with center FAB:** Home (Build), My Sets, Results (center, oversized), Analytics, Profile. The tab bar is always visible — no nested navigation that hides it.

### Effortless Interactions

| Interaction | Effortless Standard | How |
|-------------|-------------------|-----|
| Generate a random set | One tap | Quick Pick button, visible without scrolling |
| Save a set | One tap | Save button appears immediately after generation |
| Check if you won | Tap notification -> tap set | Notification deep-links to reveal screen |
| Switch between app sections | Always one tap | Tab bar never hidden, always 5 tabs |
| Start over | One tap | Clear button resets grid |
| See tonight's numbers | Open app | Results tab shows latest draw, no navigation |
| View your sets | One tap | My Sets tab, always accessible |

**What should happen automatically:**
- Anonymous auth on first launch (no sign-up)
- Match computation when results arrive (Edge Function, not user-initiated)
- Draw Day mode activation at midnight Tue/Sat (based on device time)
- Background sync of saved sets (when connectivity available)
- TanStack Query cache hydration on cold start (no loading spinner for cached data)

### Critical Success Moments

1. **First Quick Pick (0-5 seconds):** Dana taps Quick Pick, numbers animate onto grid, she saves. If this feels instant and fun, she stays. If it's confusing or slow, she's gone.

2. **First Match Reveal (~10-15 seconds):** The user taps a greyed-out set after a draw. Numbers light up one by one — green for match, grey for miss. Strong number reveals last with dramatic pause. Haptic pulses on each match. Ranking text appears. This is the entire product compressed into 15 seconds. It must be flawless.

3. **First Guru Pick (~30-60 seconds):** Avi opens the Guru Pick modal. Dark theme, glowing filter controls. He activates hot number weighting, overdue priority, pair synergy. Stars accumulate — "3 Improvements Applied." He generates. The set feels *crafted*, not random. He thinks: "this is what I've been doing in my notebook, but better." If this feels like filling out a form, he never pays for Pro.

4. **First Draw Day Return:** It's Tuesday. Dana gets a subtle vibe shift — the warm gradient banner appears, "Lock In Before Draw" replaces "Save." She didn't plan to open the app, but the notification and banner pulled her in. If Draw Day doesn't feel different from any other day, the twice-weekly heartbeat never forms.

5. **First Pro Limit Hit:** Avi has used 3/3 Smart Picks this week. He taps Guru Pick and sees a contextual gate: "You've used 3/3 Guru Picks this week. Unlock unlimited with Pro." If this feels like a wall, he's annoyed. If it feels like "you've outgrown the free tier — you're ready for Pro," he upgrades.

## Desired Emotional Response

### Primary Emotional Goals

| Emotion | When | Why It Matters |
|---------|------|---------------|
| **Mastery** | Building sets, configuring filters | Users feel like strategists, not gamblers. Their effort is visible and valued. |
| **Anticipation** | Draw Day mode, countdown, "Lock In" | The twice-weekly heartbeat. Users feel part of a shared cultural moment. |
| **Delight** | Match Reveal, Quick Pick animation | The payoff. Beautiful regardless of outcome — the ritual rewards participation. |
| **Quiet confidence** | Non-draw days, browsing analytics | "My sets are locked in. I have a strategy. Tuesday is coming." |

### Emotional Journey Map

```
First Launch          Build              Draw Day           Reveal              After
─────────────────────────────────────────────────────────────────────────────────────
Intrigued        ->  Ownership       ->  Anticipation   ->  Delight         ->  Motivated
"one tap and       "I crafted this"    "tonight we        "that was            "let me
 I'm in"                                find out"          beautiful"           tweak my
                                                                                filters"
```

**The weekly emotional rhythm:**

| Day | Emotional Tone | App Behavior |
|-----|---------------|--------------|
| **Sunday-Monday** | Quiet reflection | Analytics browsing, set refinement. App is calm, muted. No urgency. |
| **Tuesday** (draw day) | Rising anticipation | Warm gradient activates at midnight. Countdown banner. "Lock In" CTA. Energy builds all day. |
| **Tuesday night** | Peak excitement -> delight | Results arrive. Notification creates urgency. Reveal delivers the payoff. |
| **Wednesday** | Warm afterglow | Reveal results still accessible. Refinement loop: adjust filters, build new sets. |
| **Thursday-Friday** | Quiet confidence | Sets are saved. App is calm. "Saturday is coming." |
| **Saturday** (draw day) | Rising anticipation again | Same draw-day energy. The cycle repeats. |

**Non-draw days are intentionally quiet.** No push notifications, no urgency banners, no engagement tricks. The app is a calm analytics tool — browse your sets, explore the heatmap, refine filters at your own pace. This quiet makes draw days feel special by contrast. The gradient banner appearing on Tuesday midnight should feel like the stadium lights turning on.

### Micro-Emotions

**Confidence vs. Confusion:**
- The number grid must feel immediately obvious — tap a number, it lights up. No instructions needed.
- Guru Pick filters must feel powerful but not confusing. Each filter has a clear name and a single slider/toggle. No multi-step configuration.
- The star counter ("3 Improvements Applied") gives confidence that effort was invested without requiring the user to understand the math.

**Trust vs. Skepticism:**
- Official Lotto brand colors (red #DC2626) build instant trust — "this is the real thing."
- Draw results sourced from Pais.co.il — data provenance is implicit.
- Percentile rankings are honest — no inflated "you almost won!" language for 0/6.
- Store compliance disclaimer is visible but non-intrusive.

**Excitement vs. Anxiety:**
- Draw Day builds excitement without anxiety. The countdown is warm (gradient), not aggressive (red timer).
- Match Reveal is suspenseful but never punishing. Even 0/6 gets a graceful animation and honest context.
- Pro limits are framed as graduation ("you've outgrown free"), not scarcity ("you've run out").

**Accomplishment vs. Frustration:**
- Every set saved is an accomplishment — the user created something.
- Filter configuration visible via star count — effort is acknowledged.
- No dead ends: after reveal, the app suggests refinement. After hitting a limit, it offers upgrade. Every state has a next step.

### Design Implications

| Emotional Goal | UX Design Approach |
|---------------|-------------------|
| **Mastery** | Guru Pick as full-screen dark modal with glowing accents. Star counter for filter count. Filter names that sound powerful ("Overdue Priority", "Pair Synergy", "Prime Bias"), not clinical. |
| **Anticipation** | Draw Day gradient banner across all screens. Countdown with hours:minutes. "Lock In Before Draw" replaces "Save." Center FAB pulses on draw days. |
| **Delight** | Match Reveal: sequential number lighting, haptic per match, dramatic Strong Number pause, percentile ranking. Quick Pick: numbers animate onto grid with satisfying haptic. Results Drop: ball-by-ball with confetti. |
| **Quiet confidence** | Non-draw days: no urgency, no banners, muted color palette (the warm gradient is absent). Analytics browsing is calm and exploratory. Tab bar is stable and predictable. |
| **Aspiration (not frustration)** | Pro gates use gradient borders and lock badges — "premium", not "blocked." Contextual gating text explains why and what upgrading unlocks. 3 free Smart Picks/week lets users experience the power before paying. |
| **Ownership** | Saved sets show creation date, source (Manual/Quick/Guru), filter count. Pinned sets at top of My Sets. Set cards feel like personal artifacts, not disposable tickets. |

### Emotional Design Principles

1. **The app has a heartbeat, not a pulse.** Twice-weekly energy, not constant notifications. Quiet days make draw days special. Never nag.

2. **Losing is graceful, not invisible.** Don't hide bad results or spin them. Show the honest percentile, keep the animation beautiful, and close with a path forward ("refine your filters").

3. **Effort is always visible.** Star counters, filter names, set source labels — every choice the user made is reflected back. Random feels random. Crafted feels crafted.

4. **Gates are doors, not walls.** Free-tier limits are framed as "you're ready for more" not "you've been cut off." The upgrade path is always one tap away, never a dead end.

5. **Silence is a feature.** The absence of notifications on Wednesday is as intentional as the push notification on Tuesday night. Restraint builds trust.

## UX Pattern Analysis & Inspiration

### Inspiring Products Analysis

**Strava (engagement loop reference — from brainstorming):**
- **What it does well:** Transforms a solo activity (running) into a data-rich personal achievement system. Every run generates stats, comparisons, and personal records.
- **Transferable:** The post-activity summary is the Match Reveal analog. Strava makes a Tuesday morning jog feel like an achievement. Israeli Lotto makes a 0/6 result feel like data, not defeat.
- **Key pattern:** Activity -> Stats -> Social proof -> Motivation to improve. Our version: Build -> Reveal -> Percentile -> Refine filters.

**Notion (speed + clean density):**
- **What it does well:** Information-dense screens that don't feel overwhelming. Clean typography hierarchy. Instant response to every interaction.
- **Transferable:** The Analytics screen and My Sets list need this density-without-clutter approach. Typography weight (not color or borders) to create hierarchy.
- **Key pattern:** Whitespace as structure. Instant state changes on tap. Focused editing modes (-> Guru Pick modal).

**Xiaomi Home (warm, comfortable UI):**
- **What it does well:** Cards with generous padding. Soft shadows. Rounded corners. Feels cozy, not clinical.
- **Transferable:** Set cards in My Sets, draw result cards, analytics widgets. Soft surfaces, not hard grids.
- **Key pattern:** Card-based layout with soft elevation. Generous touch targets. Warm neutrals as background, color reserved for meaningful data.

**Bit (playful micro-interactions):**
- **What it does well:** Small animations that acknowledge user actions. Buttons that bounce. Transitions with personality.
- **Transferable:** Quick Pick number animation, save feedback, filter toggle activation. Every tap gets a micro-response.
- **Key pattern:** Micro-animations on state changes. Spring physics for interactive elements. Haptic confirmation on meaningful actions.

**YouTube (snappy responsiveness):**
- **What it does well:** Tab switching instant. Scrolling 60fps always. Content appears immediately via skeletons. Pull-to-refresh fluid.
- **Transferable:** Tab switching between 5 tabs must be instant. My Sets scrolling must be buttery (FlashList). No loading spinners — skeletons only.
- **Key pattern:** Perceived performance through skeletons and cached data. Tab state preserved on switch-back.

**Pixel / Material You (friendly-solid aesthetic):**
- **What it does well:** Rounded, friendly geometry. Clean but warm. Color used meaningfully, not decoratively. Grounded with a hint of playfulness.
- **Transferable:** Overall aesthetic direction. Number grid cells should feel solid and tappable. Color palette uses Lotto red as accent, not surface color.
- **Key pattern:** Large touch targets with rounded geometry. Color as semantic signal. Backgrounds soft and warm, not pure white/black.

### Transferable UX Patterns

**Navigation:**
- 5-tab bottom bar, always visible (YouTube pattern). Tab state preserved on switch-back.
- Center FAB oversized for Results. No hamburger menus, no drawers.
- Guru Pick as full-screen modal — clear mode shift (Notion focused-editing pattern).

**Curated Collection (My Sets):**
- My Sets is a personal portfolio, not just a list. The arrangement conveys identity: pinned sets at top (these are my core numbers), recent sets next, older sets below.
- Phase 1: Pin + chronological ordering. Phase 2: manual drag reorder if users request it.
- Each set card feels like a personal artifact — creation date, source badge (Manual/Quick/Guru), filter star count. Xiaomi Home card warmth.

**Cards & Widgets:**
- Set cards: Soft shadows, rounded corners, generous padding (Xiaomi Home).
- Analytics widgets: Notion density — multiple data points per widget, clear typography hierarchy.
- Draw results: Stacked cards with date/number hierarchy. Most recent at top.

**Micro-interactions:**
- Every meaningful tap gets a response. Number selection bounces slightly. Save button pulses. Filter toggle slides.
- Quick Pick: numbers animate into grid cells with staggered timing (50ms per number).
- Star counter: each star scales up as filters are applied.

**Performance:**
- YouTube-level snappiness: tab switches <100ms. List scrolling 60fps (FlashList). Cold start shows cached data immediately.
- Skeleton screens for all loading states. Pulsing placeholder for pending results.

**Emotional tone:**
- Pixel warmth: soft backgrounds (bg #0F0F14 dark, #F5F5F7 light — warm neutrals, not pure black/white).
- Lotto red #DC2626 as semantic accent, not surface color.

### Three Mode Shifts

The app has three distinct mode shifts, each with its own visual signature:

| Mode Shift | Trigger | Visual Signature | Feel |
|-----------|---------|-----------------|------|
| **Normal -> Guru Pick** | Tap Guru Pick button | Screen transitions to full-screen dark modal. Glowing accents, filter controls. | Entering the lab. Power-up. |
| **Normal -> Draw Day** | Midnight Tue/Sat (automatic) | Warm gradient banner appears across all tabs. "Lock In" CTA replaces "Save." Center FAB pulses. | Stadium lights turning on. Anticipation. |
| **Pre-reveal -> Reveal** | Tap greyed/shimmering set card | Card expands or transitions. Numbers light sequentially. Haptics fire. | Unwrapping a gift. Suspense -> resolution. |

These three mode shifts must feel cohesive (same animation quality, same haptic language) but visually distinct (dark for Guru, warm for Draw Day, sequential lighting for Reveal).

### Two Animation Modes

**Responsive animations (spring physics):** For interactive UI elements — user taps and the element responds. Uses `withSpring()` in Reanimated.
- Button press/release
- Number cell selection bounce
- Toggle/slider interactions
- Card press feedback
- Save button pulse

**Choreographed animations (timed sequences):** For narrative UI — a story unfolds in steps with fixed timing. Uses `withDelay()` + `withTiming()` in Reanimated.
- Match Reveal: numbers light up one by one (fixed interval per number, not spring)
- Results Drop: balls animate in sequentially
- Quick Pick: numbers stagger onto grid (50ms per number)
- Draw Day banner entrance

Spring physics is wrong for choreographed sequences — springs resolve unpredictably, which would break the carefully timed reveal narrative.

### Animation Priority Tiers

**P0 — Ship-blocking (these ARE the product):**
- Match Reveal: sequential number lighting, haptic per match, Strong Number dramatic pause, ranking text reveal
- Results Drop: ball-by-ball animation with confetti burst
- Quick Pick: staggered number animation onto grid with haptic confirmation

**P1 — Should have (quality signal):**
- Draw Day banner entrance/exit transition
- Save button feedback (pulse/glow on tap)
- Number grid cell tap feedback (bounce + color change)
- Set card pre-reveal shimmer state

**P2 — Nice to have (polish, implementer's judgment):**
- Star counter increment animation
- Filter toggle spring physics
- Set card save animation (card slides into My Sets)
- Tab switch cross-fade

P0 gets detailed animation spec in this UX doc. P1 gets basic direction. P2 is left to the implementer.

### Guru Pick Discoverability

Avi needs to discover Guru Pick without a tutorial. Dana should not be distracted by it.

**Visual differentiation:** Guru Pick button has a distinct premium treatment — subtle glow or gradient border that signals "this is different from Quick Pick." Not a lock badge (it's free 3x/week), but a visual hierarchy that says "advanced."

**Label:** "Guru Pick" with a small "Smart Filters" subtitle underneath. Communicates value before tapping.

**Contextual nudge (one-time):** After Dana saves her first Quick Pick set, a subtle one-line prompt appears below the save confirmation: "Want a smarter set? Try Guru Pick." Dismissible, shown once ever. Not a tutorial — a contextual suggestion at the moment of highest receptivity.

### Anti-Patterns to Avoid

1. **Lottery app cliches:** Flashing neon, slot-machine animations, gold/glitter particles. Premium analytics aesthetic, not casino.
2. **Information overload on first launch:** No tutorial carousels, no feature tours. Dana taps Quick Pick within 5 seconds.
3. **Loading spinners:** Skeleton screens only. Cached data renders instantly.
4. **Aggressive Pro upsells:** No full-screen takeovers. Passive gating — gradient borders, lock badges, contextual inline prompts only when a limit is hit.
5. **Stiff linear animations:** Spring physics for responsive UI, choreographed timing for narrative sequences. No `ease-in-out` CSS-style transitions.
6. **Tiny touch targets:** Minimum 44x44pt per grid cell. Avi with reading glasses must tap reliably.

### Design Inspiration Strategy

**Adopt:**
- Xiaomi Home card warmth for set cards and analytics widgets
- YouTube snappiness for tab switching and list scrolling
- Pixel/Material You rounded geometry and warm neutrals
- Notion typography hierarchy for information-dense screens

**Adapt:**
- Strava's activity summary -> Match Reveal (lotto match stats, not running stats)
- Bit's playful micro-interactions -> tempered for utility app (playful, not childish)
- Material You color system -> Lotto red #DC2626 as semantic accent
- Pinterest/Spotify collection pattern -> My Sets as curated portfolio

**Avoid:**
- Casino/lottery visual cliches
- Apple-sterile minimalism (too cold)
- Tutorial-heavy onboarding
- Loading spinners (skeletons only)
- Spring physics on choreographed sequences

## Design System Foundation

### Design System Choice

**Custom design system built on NativeWind utility classes.** No pre-built component library.

This is the right approach because:
- Pre-built RN component libraries (React Native Paper, Tamagui, NativeBase) impose their own visual language. Our aesthetic is a specific blend (Pixel warmth + Lotto brand + premium fintech) that no library matches.
- NativeWind gives us Tailwind's utility-first approach with zero visual opinions. We define every token, every component from scratch.
- Solo dev means fewer components to maintain. We're building ~15-20 reusable components, not a 100-component library.

### Implementation Approach

**Token-driven design via `tailwind.config.js`:**

All visual decisions encoded as Tailwind tokens. Components consume tokens, never hardcoded values.

```
tailwind.config.js
  theme.extend
    colors         — semantic tokens from PRD palette
    borderRadius   — rounded-xl as default card radius
    spacing        — touch-target-aware scale
    fontSize       — typography scale
    boxShadow      — soft elevation for cards
```

**Component primitives built in `components/`:**
- Only truly shared components (3+ features): `errorBoundary.tsx`, `skeleton.tsx`, `drawDayBanner.tsx`, `providers.tsx`
- Feature-specific components live in their feature directory
- No "design system package" — components are just files in the repo

**Dark mode via NativeWind `dark:` variant:**
- Every component that has color uses both light and dark tokens: `className="bg-surface dark:bg-surface-dark"`
- Theme toggle in Zustand, applied via NativeWind's `useColorScheme()`
- No runtime theme switching logic in components — it's all in the class names

### Customization Strategy

**Color Tokens (from PRD, confirmed in architecture):**

| Token | Light | Dark | Usage |
|-------|-------|------|-------|
| `bg` | #F5F5F7 | #0F0F14 | App background |
| `surface` | #FFFFFF | #1C1C24 | Cards, sheets |
| `surfaceElevated` | #FFFFFF | #262630 | Modals, elevated cards |
| `text` | #1A1A2E | #F0F0F5 | Primary text |
| `textSecondary` | #6B7280 | #9CA3AF | Secondary text |
| `textMuted` | #9CA3AF | #6B7280 | Tertiary/hint text |
| `border` | #E5E7EB | #2D2D3A | Dividers, card borders |
| `primary` | #DC2626 | #EF4444 | Lotto red (selected numbers, CTAs) |
| `primaryLight` | #FEE2E2 | #3B1111 | Primary backgrounds/tints |
| `strong` | #F59E0B | #FBBF24 | Strong Number gold |
| `success` | #22C55E | #22C55E | Match indicator |
| `miss` | #9CA3AF | #6B7280 | Miss indicator (greyed) |
| `pro` | #7C3AED | #7C3AED | Pro features, gradient accents |

**Typography Scale:**

| Token | Size | Weight | Usage |
|-------|------|--------|-------|
| `heading` | 24px | Bold (700) | Screen titles |
| `subheading` | 18px | Semibold (600) | Section headers |
| `body` | 16px | Regular (400) | Primary content |
| `bodySmall` | 14px | Regular (400) | Secondary content, labels |
| `caption` | 12px | Medium (500) | Badges, meta info |
| `number` | 20px | Bold (700) | Numbers in grid and cards |
| `numberLarge` | 28px | Bold (700) | Draw result numbers |

Font family: System default (San Francisco on iOS, Roboto on Android). No custom fonts in Phase 1.

**Spacing & Touch Targets:**

| Token | Value | Usage |
|-------|-------|-------|
| `touch` | 44px | Minimum touch target (number grid cells, buttons) |
| `cardPadding` | 16px | Internal card padding |
| `cardGap` | 12px | Gap between cards in lists |
| `sectionGap` | 24px | Gap between screen sections |
| `screenPadding` | 16px | Horizontal screen margins |

**Border Radius:**

| Token | Value | Usage |
|-------|-------|-------|
| `sm` | 8px | Small elements (badges, chips) |
| `md` | 12px | Buttons, input fields |
| `lg` | 16px | Cards, widgets |
| `xl` | 24px | Modals, bottom sheets |
| `full` | 9999px | Circular elements (number cells, FAB) |

Number grid cells: `full` radius (circular). Cards: `lg`. Buttons: `md`. Pixel/Material You rounded-friendly geometry.

**Elevation (soft shadows for card warmth):**

| Token | Shadow | Usage |
|-------|--------|-------|
| `none` | — | Flat elements |
| `sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift (light mode) |
| `md` | `0 4px 6px rgba(0,0,0,0.07)` | Cards (light mode) |
| `lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, elevated sheets (light mode) |

Dark mode: shadows replaced with subtle border (`border-border`) — shadows are invisible on dark backgrounds.

## Defining Experiences

### The Match Reveal (primary — the product IS this)

**How users describe it:** "Tap your set after a draw and watch your numbers light up one by one."

**User mental model:** Scratch cards. The anticipation of slowly revealing a result, not checking a number list. Scratch cards are fun even when you lose because the *process* of revealing is the entertainment. Match Reveal is a digital scratch card where the animation IS the value.

**Experience mechanics:**

| Step | What Happens | Duration | Feedback |
|------|-------------|----------|----------|
| 1. Pre-reveal state | Set card is greyed out with subtle shimmer. "Tap to reveal" text. | Persistent until tap | Visual: shimmer animation (P1). Invites touch. |
| 2. Tap | User taps the set card. | Instant | Haptic: light tap confirmation |
| 3. Card expansion | Card expands or transitions to reveal view. Numbers appear in circles, all grey/hidden. | ~300ms | Choreographed transition (not spring) |
| 4. Sequential reveal | Numbers light up one by one, left to right. Each number checks against winning numbers. | ~500ms per number (3s for 6 numbers) | **Match:** Circle fills green (#22C55E), haptic medium pulse. **Miss:** Circle stays grey, no haptic. |
| 5. Dramatic pause | After 6th regular number, brief pause before Strong Number. | ~800ms | Silence. Tension builds. |
| 6. Strong Number | Strong Number circle reveals. Gold (#F59E0B) if match, grey if miss. | ~500ms | **Match:** Gold fill + strong haptic + subtle screen flash. **Miss:** Grey fill, soft haptic. |
| 7. Results summary | Match count + percentile fade in below numbers. | ~400ms | "3/6 - Better than 78% of combinations" |
| 8. Post-reveal CTA | Subtle prompt appears. | After summary | "Refine your filters" or "Build a new set" — closes the loop back to Build |

**Total reveal time: ~6-7 seconds.** Long enough to feel like a ritual, short enough to not feel tedious. Each set reveals independently — user controls the pace.

**For systematic sets (8/10/12 numbers):** The reveal shows the best 6-number combination (precomputed by Edge Function). The other numbers in the set are visible but greyed out — only the best combo participates in the reveal sequence. Header shows: "Best of 924 combinations."

**Success criteria:**
- User watches the entire reveal (doesn't skip or close)
- User taps the next set card to reveal again (the ritual is worth repeating)
- User screenshots the result (the ranking text creates a shareable moment)

### The Guru Pick (secondary — the conversion driver)

**How users describe it:** "I opened the special mode and turned on smart filters. It felt like hacking the system."

**User mental model:** Power-ups in a game. You're not configuring settings — you're activating abilities. Each filter is a tool in your arsenal.

**Experience mechanics:**

| Step | What Happens | Feedback |
|------|-------------|----------|
| 1. Entry | User taps "Guru Pick" button (gradient border, "Smart Filters" subtitle) | Full-screen modal slides up. **Mode shift:** screen goes dark. Glowing accent elements appear. |
| 2. Filter selection | 7 filters displayed as toggleable cards/sliders. Each has: name, brief description, toggle/slider. | Each activation: star appears in counter, subtle glow pulse on the filter. "1 Improvement Applied" -> "2 Improvements Applied" |
| 3. Generate | User taps "Generate" button | Numbers compute (<2s). Loading: the star counter pulses. Result: numbers appear in a preview grid with staggered animation. |
| 4. Preview | Generated set shown in the dark modal with numbers and star count | User can: "Save" (exits modal, saves set) or "Regenerate" (new set with same filters) or "Back" (discard) |
| 5. Save | User saves the generated set | Modal dismisses. Set appears in My Sets with source badge "Guru" and star count visible. Haptic success confirmation. |

**Filter presentation (the "superpower" feel):**

| Filter | Display Name | Control | Description |
|--------|-------------|---------|-------------|
| Hot/Cold weighting | "Frequency Bias" | Slider (cold <-> hot) | "Favor numbers drawn frequently — or those due for a comeback" |
| Overdue priority | "Overdue Priority" | Toggle + intensity slider | "Boost numbers that haven't appeared recently" |
| Pair synergy | "Pair Synergy" | Toggle | "Include number pairs that historically appear together" |
| Odd/even ratio | "Balance: Odd/Even" | Preset selector (auto/3:3/4:2) | "Control the odd-to-even ratio in your set" |
| High/low balance | "Balance: High/Low" | Preset selector (auto/3:3/4:2) | "Control the split between high (19-37) and low (1-18)" |
| Sum range | "Sum Zone" | Range slider (50-200) | "Target the statistical sweet spot for number totals" |
| Prime bias | "Prime Bias" | Toggle | "Favor prime numbers in your set" |

**Success criteria:**
- Avi activates 2+ filters (engagement with the system)
- Avi generates more than once (iterating on strategy)
- Avi converts to Pro after hitting the 3/week limit

### The Draw Day Transformation (tertiary — the engagement heartbeat)

**How users describe it:** "On draw days the whole app changes. It gets exciting."

**User mental model:** Game day. The stadium fills up, the lights change. Something is about to happen.

**Experience mechanics:**

| Time | What Changes | Visual |
|------|-------------|--------|
| **Midnight Tue/Sat** | Draw Day activates | Warm gradient banner slides down from top of every screen. Countdown starts (HH:MM:SS). Center FAB begins subtle pulse glow. |
| **All day** | Banner persists, countdown ticks | "Save" button on Build screen changes to "Lock In Before Draw." Banner shows: "Draw in 14h 35m" |
| **~22:00-23:30** | Results window | Banner text changes: "Draw happening now..." Pulsing intensifies. |
| **Results arrive** | Notification + Results Drop | Push notification: "Your set matched 3 — tap to reveal." Results tab: winning numbers animate in ball-by-ball with confetti. |
| **After results** | Reveal available | Set cards on My Sets shimmer (pre-reveal state). Banner changes: "Results are in — reveal your sets." |
| **Next day** | Draw Day deactivates | Gradient banner fades. App returns to quiet mode. "Lock In" reverts to "Save." FAB stops pulsing. |

**Success criteria:**
- User opens app on draw day without push notification (ambient transformation pulled them in)
- User locks in a set before the draw (CTA conversion worked)
- User checks results within 2 hours of draw (notification drove return)

### Novel vs. Established Patterns

| Pattern | Type | Notes |
|---------|------|-------|
| Match Reveal sequential lighting | **Novel** | Inspired by scratch cards but digital. Needs careful choreography. |
| Guru Pick full-screen modal | **Established** | Notion/Instagram focused editing mode. Familiar pattern, unique treatment. |
| Draw Day ambient transformation | **Novel** | Time-aware UI state shift. Rare in consumer apps. |
| 5-tab navigation with center FAB | **Established** | Instagram, YouTube. Center button slightly larger. |
| Swipe to save/dismiss (bulk) | **Established** | Tinder-style. Applied to bulk set review. |
| Number grid tap selection | **Established** | Calculator/keypad model. Innovation: animation feedback + circular cells. |

## Visual Design Foundation

### Color System Strategy

**Brand color source:** Official Israeli Lotto red (#DC2626). Not a design choice — brand fidelity. Users associate this red with Lotto.

**Color usage rules:**

| Color | Used For | Never Used For |
|-------|---------|---------------|
| `primary` (Lotto red) | Selected numbers, primary CTAs, active tab indicator | Backgrounds, large surfaces |
| `strong` (gold) | Strong Number exclusively | Regular numbers, buttons, text |
| `success` (green) | Match indicator only | Buttons, text, backgrounds |
| `miss` (grey) | Miss indicator, disabled states | — |
| `pro` (purple) | Pro feature badges, gradient borders, upgrade CTA | Non-Pro UI elements |
| `surface` | Cards, containers | — |
| `bg` | Screen backgrounds | Cards |

**Color ratios:** ~70% neutral (bg/surface/text), ~20% subtle (borders, secondary text, shadows), ~10% semantic color (primary, gold, green, purple). Color is signal, not decoration.

**Draw Day color overlay:** Warm gradient (`linear-gradient(135deg, #DC2626 0%, #F59E0B 100%)` at low opacity) as banner. Additive overlay — does not replace the color system.

**Guru Pick dark mode override:** Forced dark theme regardless of user setting. Background: #0A0A12 (darker than standard dark bg). Accents glow with `pro` purple and subtle cyan/teal highlights. "Entering the lab" mode shift.

### Typography Strategy

**Font family:** System defaults only (San Francisco iOS, Roboto Android). No custom fonts — zero bundle impact, no loading latency, automatic Hebrew support in Phase 2.

**Number rendering:** Numbers are the primary visual content. Must be bold, clear, and use tabular/monospaced figures so "1" and "37" occupy consistent width in grids. High contrast — passes WCAG AA minimum.

### Layout Strategy

**Screen anatomy (every tab screen):**

```
┌─────────────────────────┐
│ Status Bar (transparent) │  Overlays app content. Text color adapts to context.
├─────────────────────────┤
│ Draw Day Banner         │  Only Tue/Sat. Extends behind status bar (edge-to-edge).
├─────────────────────────┤
│                         │
│ Screen Content          │  screenPadding (16px) horizontal margins.
│                         │  sectionGap (24px) between sections.
│                         │
├─────────────────────────┤
│ Tab Bar (5 tabs)        │  Always visible. Center FAB oversized.
└─────────────────────────┘
```

**Status bar:** Transparent overlay via Expo `StatusBar` component (`translucent={true}`). Text color adapts: dark content on light bg, light content on dark bg / draw day gradient / Guru Pick modal. App feels edge-to-edge and immersive while preserving time/battery info.

**Grid system:** No formal column grid. Full-width layout with `screenPadding` margins. Number grid uses fixed 7-column layout (37 numbers, ~6 rows).

**Content density:** Xiaomi Home warmth — generous card padding (16px), comfortable gaps (12px). Every element has breathing room. Full screen of content visible without scrolling on Build screen (grid + strong number + buttons above fold). My Sets and Analytics are scrollable lists.

**Safe areas:** All screens respect `react-native-safe-area-context` insets. No content behind notches or home indicators.

### State-Based Visual Changes

| State | Visual Treatment |
|-------|-----------------|
| **Default (non-draw day)** | Standard theme. No banner. Calm neutrals. "Save" button. |
| **Draw Day** | Warm gradient banner extends behind status bar. "Lock In Before Draw." Center FAB pulses. Status bar text: light. |
| **Post-draw (unrevealed)** | Set cards shimmer (grey + animated gradient). "Tap to reveal." |
| **Post-reveal** | Match results shown. Green/grey circles. Ranking text. Static. |
| **Pro locked** | Gradient border (purple->cyan). Lock badge. Content visible but blurred/partial. |
| **Pro unlocked** | Normal rendering. Pro feels like the default, not a decoration. |
| **Empty state** | Friendly icon + single action prompt. "Tap Quick Pick to generate your first set." |
| **Loading** | Skeleton screen matching layout shape. Pulsing placeholder for pending results. |
| **Error** | Screen-level error boundary. Friendly message + retry action. No technical details. |
| **Offline** | Subtle inline indicator ("Offline — showing cached data"). Full set functionality. |

## Design Direction

### Chosen Direction

**Warm utility with retro ticket character.** Pixel/Material You rounded geometry + official Lotto red + Xiaomi Home card warmth + Courier retro number font + Stitch-inspired card accents.

### Key Design Decisions

**Tab bar structure (revised):** Build is the center FAB, not Results.
- Tab order: My Sets, Results, **Build (center, oversized FAB)**, Analytics, Profile
- Build is the primary action. Results is passive history.

**No screen titles.** Active tab icon provides context. Screens use content as header (section labels, jackpot card, time range tabs). More vertical space.

**Set card design (from Stitch):**
- Left accent stripe (4px) color-coded: Guru = purple (`pro`), Quick = red (`primary`), Manual = grey (`text-muted`)
- Numbers in Courier font, weight 600
- Card shadow for warmth (light mode), border accent (dark mode)

**Number rendering:**
- Font: Courier (system font, monospaced, retro ticket feel)
- Weight: 600 throughout (grid, cards, draw results)
- Grid cells: perfectly round (50% radius, 1:1 aspect ratio), 42px diameter
- Selected cells: filled primary red + subtle elevation shadow (`0 2px 8px rgba(220,38,38,0.25)`) — number "pops up"
- Unselected cells: flat, border only

**Jackpot display:** Full-width card, 42px bold amount, golden shimmer glide animation. Hero element on Results screen.

**Guru Pick modal:** Forced dark (#08080E). Gradient title text. Active filters glow purple. Star counter gold/grey. "Entering the lab" mode shift.

**Status bar:** Transparent overlay. Text adapts to background context.

### Implementation Notes

- Courier is system font on iOS/Android — no bundle cost
- Left accent stripe: `borderLeftWidth: 4, borderLeftColor: semanticColor`
- Selected cell elevation: Reanimated spring on selection (P1 tier)
- Jackpot shimmer: Reanimated withRepeat + withTiming (P2 tier)

## User Journey Flows

### Journey 1: First Launch -> First Set (Dana's Entry)

**Goal:** New user generates and saves first set in under 10 seconds.

**Flow:** App opens -> silent anonymous auth -> Build screen with empty grid -> first-visit prompt ("Tap Quick Pick to generate your first set") -> user taps Quick Pick -> numbers animate onto grid (staggered, haptic) -> Save button glows -> user taps Save -> haptic confirmation -> one-time nudge ("Want a smarter set? Try Guru Pick")

**Screen states:**
1. Empty grid — 37 unselected cells, Quick Pick prominent, Guru Pick secondary with gradient border
2. Post-Quick Pick — 6 red numbers (popped with shadow) + 1 gold Strong Number, counter "6/6", Save activates
3. Post-Save — success haptic, one-time Guru Pick nudge appears

**Edge case:** Quick Pick replaces all — always generates fresh 6+1 regardless of current selection.

### Journey 2: Guru Pick -> Crafted Set (Avi's Power Play)

**Goal:** Strategist configures filters, generates filtered set, saves feeling like a genius.

**Flow:** Build screen -> tap Guru Pick -> check Smart Picks remaining -> if available: full-screen dark modal slides up (mode shift) -> 7 filters displayed, all off -> user toggles filters, star counter updates -> tap Generate (<2s) -> preview numbers in modal -> Save (modal dismisses, set saved with Guru badge + stars) / Regenerate / Back

**Guru Pick modal:** Full-screen Expo Router modal (`app/modal/guruPick.tsx`, `presentation: 'modal'`). Slides up from bottom. Dark theme (#08080E) regardless of user theme setting. X button top-left to close. 7 filter cards visible with comfortable spacing — no cramped bottom sheet. The full-screen takeover IS the mode shift — "you've entered the lab."

**Gate flow:** If 3/3 Smart Picks used -> contextual inline gate: "You've used 3/3 Guru Picks this week. Unlock unlimited with Pro." -> upgrade modal or back to Build.

**Bulk generation (FR10):** "Generate 20" button alongside single Generate in Guru modal. Opens bulk review screen — swipe right to save, swipe left to dismiss. Same filters applied to all 20 sets.

### Journey 3: Draw Day -> Reveal -> Refine (The Full Loop)

**Goal:** User experiences the complete engagement cycle.

**Timeline:**
- **Midnight Tue/Sat:** Draw Day activates. Warm gradient banner on all screens. "Lock In Before Draw" replaces Save. Center FAB pulses.
- **All day:** Banner with countdown (HH:MM). User builds/locks in sets.
- **~22:00-23:30:** Draw happens. Pipeline fetches. If valid: store + compute matches + push notification. If not: pulsing placeholder.
- **Notification:** "Your set matched 3 — tap to reveal"
- **My Sets:** Saved sets show shimmer/grey (pre-reveal). User taps a card.
- **Reveal:** Card transitions to reveal view. Numbers light sequentially (500ms each). Match = green + haptic. Miss = grey. Dramatic pause (800ms) before Strong Number. Score + percentile fade in.
- **Post-reveal:** "Refine Your Filters" CTA -> Build/Guru Pick. Or tap next set to reveal.
- **Next day:** Banner fades. App returns to quiet mode. Revealed sets show results. Cycle repeats Saturday.

### Journey 4: Browse Results (Passive)

**Flow:** Tap Results tab -> jackpot card (hero, 46px, shimmer glide) -> latest draw results below -> scroll for past draws. If user has unrevealed sets, subtle banner: "You have unrevealed sets — check My Sets."

### Journey 5: Analytics Exploration

**Flow:** Tap Analytics tab -> time range tabs (All Time default) -> frequency heatmap (37 color-coded circles) -> tap number for detail popup (last 10 appearances, trend arrow) -> scroll to overdue numbers, odd/even, sum distribution -> Pro-gated content (blurred + gradient border + lock) -> tap lock for upgrade modal.

### Journey Patterns

| Pattern | Usage |
|---------|-------|
| **Mode shift** | Guru Pick (dark modal), Draw Day (gradient banner), Reveal (shimmer->sequential) |
| **Progressive disclosure** | Quick Pick visible, Guru Pick one tap deeper, filters inside full-screen modal |
| **Contextual gating** | Inline gate with reason + upgrade path, never dead-end |
| **Feedback loops** | Every tap gets response within 100ms |
| **Quiet -> active cycle** | Non-draw days calm, draw days energized, post-draw reveal, quiet again |

### Flow Optimization Principles

1. **Minimize taps to value.** Dana: 2 taps (Quick Pick -> Save). Avi: 4-6 taps (Guru Pick -> filters -> Generate -> Save).
2. **Never block, always guide.** Limits show inline gate with reason + action. Missing results show placeholder. Offline shows cached data.
3. **Every endpoint has a next step.** Post-reveal -> Refine. Post-save -> Guru nudge. Post-limit -> upgrade. No dead ends.
4. **Quick Pick replaces all.** Generates fresh 6+1 regardless of current selection state.

## Component Strategy

### Custom Components Inventory

No pre-built component library — everything custom on NativeWind utilities.

#### Shared (`components/`)

| Component | Purpose | States | Priority |
|-----------|---------|--------|----------|
| `errorBoundary` | Screen-level crash fallback | Error (message + retry) | P0 |
| `skeleton` | Loading placeholder | Pulsing animation | P0 |
| `drawDayBanner` | Gradient countdown across all tabs | Hidden, Active (countdown), Live, Results | P0 |
| `providers` | Root wrapper (QueryClient, Auth, Theme) | — | P0 |

#### Build (`features/sets/components/`)

| Component | Purpose | States | Priority |
|-----------|---------|--------|----------|
| `numberGrid` | 37-number grid (7 columns) | Cells: unselected (flat, border) / selected (red fill, shadow pop) | P0 |
| `strongNumberRow` | 7-number strong selection | Unselected (gold border) / selected (gold fill, shadow pop) | P0 |
| `filterPanel` | 7 filter cards in Guru Pick modal | Off (grey toggle) / on (purple glow, lightning emoji). Star counter 0-7. | P0 |
| `setCard` | Set display in My Sets | Normal, Pre-reveal (shimmer, "?"), Revealed (green/grey + score), Pinned | P0 |
| `bulkReview` | Swipe save/dismiss for bulk sets | Swipe right (save) / left (dismiss) | P1 |
| `emptyState` | No saved sets guidance | Illustration + Quick Pick CTA | P1 |

#### Results (`features/results/components/`)

| Component | Purpose | States | Priority |
|-----------|---------|--------|----------|
| `jackpotBanner` | Hero jackpot display (46px Courier, shimmer) | Amount + draw info | P0 |
| `drawCard` | Single draw result | Draw number, date, red/gold circles, prizes | P0 |
| `pulsingPlaceholder` | Results pending | Pulsing circles, "Results coming soon" | P1 |
| `prizeTierTable` | Static prize reference | Expandable table | P2 |
| `resultsDropAnimation` | Ball-by-ball results entrance | Sequential with confetti | P0 |

#### Reveal (`features/reveal/components/`)

| Component | Purpose | States | Priority |
|-----------|---------|--------|----------|
| `revealCard` | Pre-reveal shimmer state | Grey "?" numbers, shimmer, "Tap to reveal" | P0 |
| `revealAnimation` | Sequential number reveal | Per-number: hidden->match(green)/miss(grey). Strong: dramatic pause. | P0 |
| `rankingText` | Score + percentile | "4/6 - Better than 96%" + trend | P0 |

#### Analytics (`features/analytics/components/`)

| Component | Purpose | States | Priority |
|-----------|---------|--------|----------|
| `frequencyHeatmap` | 37-circle color-coded grid | Hot(red)->cold(indigo), Courier numbers | P0 |
| `numberDetail` | Tap popup per number | Last 10 appearances, trend arrow | P1 |
| `overdueWidget` | Sleeping numbers | 4 numbers with Courier count + days | P0 |
| `distributionChart` | Odd/even + sum charts | Chart (library TBD) | P1 |
| `matchHistory` | Personal match graph | Line chart over time | P1 |
| `timeRangeSelector` | Period filter tabs | Pill tabs, active = primary fill | P0 |

#### Pro Gating (cross-feature)

| Component | Purpose | Priority |
|-----------|---------|----------|
| Pro gate overlay | Blur + gradient border + lock | P0 |
| Contextual limit gate | Inline "3/3 used" + upgrade | P0 |
| Upgrade modal | Pricing, trial, purchase | P1 |

### Set Card Spec (most complex component)

**Anatomy:** 4px left accent stripe (purple=Guru, red=Quick, grey=Manual) + header (title + badge) + number circles (Courier 600, 34px, round) + meta (date + stars) + optional result (score + percentile).

**States:** Normal, Pre-reveal (shimmer + "?" + "Tap to reveal"), Revealed (green/grey matches + score), Pinned (star icon).

**Interactions:** Tap pre-reveal -> trigger reveal. Long press -> context menu (pin/delete). Swipe (bulk only) -> save/dismiss.

### Implementation Roadmap

**P0 — Core (blocks all journeys):** numberGrid, strongNumberRow, setCard (all states), filterPanel, revealAnimation + stateMachine, drawDayBanner, jackpotBanner, drawCard, frequencyHeatmap, overdueWidget, timeRangeSelector, errorBoundary, skeleton, providers, Pro gate components.

**P1 — After core works:** bulkReview, pulsingPlaceholder, numberDetail, distributionChart, matchHistory, emptyState, signInScreen, profileScreen, resultsDropAnimation.

**P2 — Polish:** prizeTierTable, star counter animation, jackpot shimmer, card save animation.

## UX Consistency Patterns

### Button Hierarchy

| Level | Usage | Style | Example |
|-------|-------|-------|---------|
| **Primary** | One per screen, main action | Full-width, `primary` fill, white text, 16px bold | "Save to My Sets", "Lock In Before Draw" |
| **Secondary** | Alternative actions | Flex-1, `surface` fill, `border` | "Quick Pick", "Guru Pick" |
| **Tertiary** | Low-emphasis actions | `surface` fill, `border`, smaller text | "Refine Your Filters" |
| **Destructive** | Delete, remove | Text-only, red | "Delete Set" (in confirmation) |
| **FAB** | Center tab action | 54px circle, `primary` fill, + icon | Build tab |

Rules: max one primary per screen. Draw Day overrides primary with gradient. Guru Pick always gradient border. All buttons min 44px height, haptic on press.

### Feedback Patterns

| Action | Visual | Haptic |
|--------|--------|--------|
| Tap confirmation | Button press scale (0.97) | Light tap |
| Number selected | Red fill + shadow pop + lift | Medium impact |
| Set saved | "Saved!" text briefly | Success |
| Quick Pick generated | Numbers stagger onto grid | Light per number |
| Reveal match | Circle green | Medium impact |
| Reveal miss | Circle grey | None |
| Strong Number match | Circle gold after 800ms pause | Heavy impact |
| Error | Error boundary + message | Error |
| Limit hit | Inline gate + upgrade | Warning |
| Offline | Subtle "Offline" banner | None |

Rule: every meaningful action gets feedback within 100ms.

### Navigation Patterns

- **Tab bar:** 5 tabs, always visible, never hides on scroll. State preserved on switch.
- **Modals:** Full-screen slide up (Expo Router). X top-left. Swipe down to dismiss.
- **No back buttons** on top-level tabs. Modal screens: X to close.
- **Deep links:** Notification -> My Sets tab for reveal.

### Empty States

| Screen | Display |
|--------|---------|
| My Sets | Icon + "Tap Quick Pick to generate your first set" + CTA |
| Results | Jackpot card visible + skeleton draw cards |
| Analytics | "Analytics appear after first draw" + skeleton |

Rule: always show one clear action. Never just "No data."

### Loading States

| Context | Pattern |
|---------|---------|
| Cold start | App shell immediate, screens populate as hydration completes |
| Tab content | Skeleton screens matching layout shape |
| Results pending | Pulsing placeholders + "Results coming soon" |
| Guru Pick generate | Star counter pulses, <2s |
| Network fetch | Background — stale-while-revalidate, no visible loading |
| Pull to refresh | Native pull-to-refresh on Results and My Sets |

Rule: skeleton screens only, never spinners.

### Gating Patterns

- **Pro locked:** Blur (4px) + gradient border (purple->cyan) + lock icon + "Unlock with Pro". Tap -> upgrade modal.
- **Limit hit:** Inline text replaces action: "3/3 used this week" + upgrade button below. No popup.
- **Set limit:** Save disabled: "10/10 saved" + "Upgrade for unlimited". Tap -> upgrade modal.

Rule: gates are inline and contextual. Always explain why + what to do next.

### Confirmation Patterns

- **Save set:** No confirmation (instant, reversible via delete)
- **Delete set:** Bottom sheet: "Delete? Can't be undone" + Delete(red) + Cancel
- **Clear grid:** No confirmation (easily re-selectable)
- **Dismiss bulk set:** No confirmation (explicit swipe intent)
- **Upgrade:** OS-handled IAP confirmation

## Responsive Design & Accessibility

### Responsive Strategy

**Platform:** React Native (Expo) — mobile-only. No desktop/tablet breakpoints needed. All layout adapts within the mobile phone spectrum (320px–430px width).

**Dynamic Grid Cells (Number Picker):**
```
cellSize = (screenWidth - 2 * screenPadding - 6 * gap) / 7
```
- 7 columns for numbers 1–37 (5 full rows + partial 6th)
- `screenPadding` and `gap` are design tokens — adjust per device testing
- Cell width is always relative to screen width — never hardcoded pixel values like 42px or 44px
- Text inside cells uses system font scaling (`allowFontScaling: true`) — respects user's phone settings
- **Two independent axes:** cells scale with screen width, number text scales with user font preferences
- If a user cranks font size in phone settings, text grows and the grid wraps/scrolls gracefully — the grid never clips or overflows horizontally

**Strong Number Row:** Same `cellSize` for 7 cells (1–7), centered below main grid.

**Layout Principles:**
- Build screen: number grid + Quick Pick + Save visible without scrolling on standard font sizes. If user has extreme font scaling, grid scrolls gracefully
- All lists use `FlatList` with dynamic item heights
- Cards use percentage-based width with fixed horizontal padding
- No hardcoded heights — content determines height

### Accessibility Strategy

**Target:** WCAG 2.1 AA equivalent for React Native.

**Color Contrast:**
- All text meets 4.5:1 contrast ratio against its background
- **Red (#DC2626):** Background/fill only — white text on red (passes AA). Never as text color on light backgrounds.
- **Green (match):** Background/fill only — white text on green (passes AA). Never as text color.
- **Gold (#F59E0B):** Background/fill only — white text on gold (passes AA). Never as text color on light backgrounds (fails AA).
- Dark mode surfaces (#121218, #1E1E28) provide high contrast for white/light text

**Touch Targets:**
- Minimum 44x44pt tap area on all interactive elements
- Grid cells: `hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}` ensures comfortable touch targets even on smaller screens
- Tab bar icons: 48x48pt touch area minimum

**Motion & Animation:**
- `AccessibilityInfo.addEventListener('reduceMotionChanged')` — reactive listener, not just initial check
- Reduce Motion ON: all animations complete instantly (duration -> 0), reveal shows final state immediately
- Animation state machines include explicit `reduceMotion` branch — not a global override, but per-animation handling
- Spring physics -> instant snap. Choreographed sequences -> final frame.

**Screen Reader:**
- `accessibilityLabel` on all number cells: "Number 17, selected" / "Number 17"
- `accessibilityRole="button"` on interactive elements
- Reveal sequence announces matches: "Number 7, match!" via `AccessibilityInfo.announceForAccessibility`
- Tab bar labels readable by VoiceOver/TalkBack

**Bold Text:**
- Test with iOS Bold Text and Android font weight accessibility settings
- Courier 600 weight holds up well under Bold Text — verify no clipping

### Testing Strategy

**5-Device Test Matrix:**

| Device | Width | Purpose |
|--------|-------|---------|
| iPhone SE (3rd gen) | 375pt | Smallest supported — grid fit validation |
| iPhone 15 | 393pt | Standard modern iPhone |
| iPhone 15 Pro Max | 430pt | Largest iPhone — spacing validation |
| Pixel 7a | 412dp | Standard Android |
| Galaxy S24 Ultra | 480dp | Large Android — density check |

**Accessibility Testing:**
- VoiceOver (iOS) + TalkBack (Android) full flow walkthrough
- Reduce Motion enabled — verify all animations respect preference
- Bold Text enabled — verify no text clipping or overflow
- Large font (maximum system setting) — verify Build screen grid still functional
- Color blindness simulation (Deuteranopia) — verify match green vs miss grey distinguishable

### Implementation Guidelines

- Use `useWindowDimensions()` for responsive calculations — updates on rotation/resize
- `PixelRatio.getFontScale()` available for conditional layout decisions at extreme scales
- All spacing via NativeWind utilities (p-4, gap-2, etc.) — consistent with design system tokens
- Logical layout properties (`start`/`end` instead of `left`/`right`) for future RTL support
- `I18nManager.forceRTL()` ready — no hardcoded directional values
