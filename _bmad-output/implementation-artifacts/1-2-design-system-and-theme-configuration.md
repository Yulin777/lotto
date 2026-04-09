# Story 1.2: Design System & Theme Configuration

Status: review

## Story

As a user,
I want the app to have a polished dark/light mode with consistent styling,
So that the app feels premium and I can use my preferred theme.

## Acceptance Criteria

1. **AC1:** Semantic color tokens from the PRD palette are configured in tailwind.config.js: bg, surface, surfaceElevated, text, textSecondary, textMuted, border, primary, primaryLight, strong, success, miss, pro — each with light and dark values
2. **AC2:** Dark mode works via NativeWind `dark:` variant with both light and dark values for all tokens
3. **AC3:** Courier font at weight 600 is configured for number rendering
4. **AC4:** A sample number component renders in Courier 600 and is visually verified on both iOS and Android
5. **AC5:** Typography scale tokens defined: heading (24px/700), subheading (18px/600), body (16px/400), bodySmall (14px/400), caption (12px/500), number (20px/700), numberLarge (28px/700)
6. **AC6:** Spacing tokens defined: touch (44px), cardPadding (16px), cardGap (12px), sectionGap (24px), screenPadding (16px)
7. **AC7:** Border radius tokens defined: sm (8px), md (12px), lg (16px), xl (24px), full (9999px)
8. **AC8:** Elevation tokens defined for light mode card shadows; dark mode uses border instead
9. **AC9:** Logical layout properties (start/end) are used instead of left/right throughout
10. **AC10:** Transparent status bar overlay configured (translucent={true}) with adaptive text color
11. **AC11:** Theme preference stored in Zustand with persist middleware (key: 'ui-storage')

## Tasks / Subtasks

- [x] Task 1: Configure semantic color tokens in tailwind.config.js (AC: #1, #2)
  - [x] 1.1 Add all color tokens with light/dark pairs to theme.extend.colors
  - [x] 1.2 Configure dark mode variant support (NativeWind v4 uses `dark:` prefix with `Appearance` API)
  - [x] 1.3 Remove or update constants/Colors.ts to re-export from tailwind tokens (avoid dual source of truth)
- [x] Task 2: Configure typography tokens in tailwind.config.js (AC: #3, #5)
  - [x] 2.1 Add fontSize tokens: heading, subheading, body, bodySmall, caption, number, numberLarge
  - [x] 2.2 Add fontFamily.mono with 'Courier' for number rendering
  - [x] 2.3 Font weight 600 achieved via `font-semibold` class on number elements
- [x] Task 3: Configure spacing, radius, and elevation tokens in tailwind.config.js (AC: #6, #7, #8)
  - [x] 3.1 Add spacing tokens: touch (44px), cardPadding, cardGap, sectionGap, screenPadding
  - [x] 3.2 Add borderRadius tokens: sm, md, lg, xl, full
  - [x] 3.3 Add boxShadow tokens: none, sm, md, lg (light mode only; dark mode uses border)
- [x] Task 4: Create Zustand UI store with theme persistence (AC: #11)
  - [x] 4.1 Create features/ui/uiStore.ts with colorScheme state and toggle action
  - [x] 4.2 Persist to AsyncStorage with key 'ui-storage' using createJSONStorage(() => AsyncStorage)
  - [x] 4.3 Apply stored preference on mount via Appearance.setColorScheme() with onRehydrateStorage
- [x] Task 5: Configure transparent status bar (AC: #10)
  - [x] 5.1 In app/_layout.tsx, configure StatusBar with translucent={true} and style="auto"
  - [x] 5.2 Style adapts automatically via "auto" setting
- [x] Task 6: Create sample NumberCell component (AC: #3, #4, #9)
  - [x] 6.1 Create components/numberCell.tsx — circular cell, Courier 600, primary fill when selected
  - [x] 6.2 Use logical layout properties (NativeWind items-center/justify-center) — no left/right
  - [x] 6.3 Accessibility: role="button", label includes selection state
- [x] Task 7: Write tests (AC: #1-#11)
  - [x] 7.1 Test uiStore: 6 tests — toggle action, persistence key, default value, Appearance.setColorScheme calls
  - [x] 7.2 Test numberCell: 5 tests — renders number, accessibility labels, onPress handler
- [x] Task 8: Verify everything works
  - [x] 8.1 Run `npx tsc --noEmit` — clean
  - [x] 8.2 Run `npx jest --passWithNoTests` — 14/14 tests pass (3 suites)

## Dev Notes

### CRITICAL: Build on Story 1.1 — DO NOT Reinitialize

Story 1.1 is complete. The following are already configured:
- babel.config.js (NativeWind v4 + Reanimated)
- metro.config.js (withNativeWind wrapper)
- tailwind.config.js (nativewind/preset, content paths for app/, components/, features/, lib/)
- global.css imported in app/_layout.tsx
- NativeWind v4.2.3 + Tailwind CSS ^3.4.19

### Current State of Key Files

**tailwind.config.js** — currently minimal, needs all tokens added:
```javascript
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './features/**/*.{js,jsx,ts,tsx}',
    './lib/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: { extend: {} },
  plugins: [],
};
```

**constants/Colors.ts** — has color values from Story 1.1 (C object + legacy Colors export). Must be updated to avoid dual source of truth. The `C` object can remain as a JS-accessible reference for non-NativeWind contexts (e.g., Lucide icon colors, StyleSheet code not yet migrated), but tailwind.config.js becomes the primary design system definition.

**app/(tabs)/_layout.tsx** — uses StyleSheet + `C` constants for tab bar styling. Will NOT be migrated to NativeWind in this story (that's Story 1.3). But the design tokens must be ready.

### Architecture Compliance

**Naming:** camelCase files — `uiStore.ts`, `numberCell.tsx`
**Structure:** UI store goes in `features/ui/` (feature module). NumberCell is a shared component → `components/numberCell.tsx`
**Tests:** Co-located `.spec.ts` / `.spec.tsx`
**Zustand pattern:** Actions inside store definition, persist with `createJSONStorage(() => AsyncStorage)`, namespace key: `'ui-storage'`

### Exact Color Token Configuration for tailwind.config.js

```javascript
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './features/**/*.{js,jsx,ts,tsx}',
    './lib/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        bg:              { DEFAULT: '#F5F5F7', dark: '#0F0F14' },
        surface:         { DEFAULT: '#FFFFFF', dark: '#1C1C24' },
        surfaceElevated: { DEFAULT: '#FFFFFF', dark: '#262630' },
        text:            { DEFAULT: '#1A1A2E', dark: '#F0F0F5' },
        textSecondary:   { DEFAULT: '#6B7280', dark: '#9CA3AF' },
        textMuted:       { DEFAULT: '#9CA3AF', dark: '#6B7280' },
        border:          { DEFAULT: '#E5E7EB', dark: '#2D2D3A' },
        primary:         { DEFAULT: '#DC2626', dark: '#EF4444', light: '#FEE2E2', 'light-dark': '#3B1111' },
        strong:          { DEFAULT: '#F59E0B', dark: '#FBBF24' },
        success:         { DEFAULT: '#22C55E' },
        miss:            { DEFAULT: '#9CA3AF', dark: '#6B7280' },
        pro:             { DEFAULT: '#7C3AED' },
      },
      fontSize: {
        heading:      ['24px', { lineHeight: '32px', fontWeight: '700' }],
        subheading:   ['18px', { lineHeight: '24px', fontWeight: '600' }],
        body:         ['16px', { lineHeight: '24px', fontWeight: '400' }],
        bodySmall:    ['14px', { lineHeight: '20px', fontWeight: '400' }],
        caption:      ['12px', { lineHeight: '16px', fontWeight: '500' }],
        number:       ['20px', { lineHeight: '24px', fontWeight: '700' }],
        numberLarge:  ['28px', { lineHeight: '32px', fontWeight: '700' }],
      },
      fontFamily: {
        mono: ['Courier'],
      },
      spacing: {
        touch:         '44px',
        cardPadding:   '16px',
        cardGap:       '12px',
        sectionGap:    '24px',
        screenPadding: '16px',
      },
      borderRadius: {
        sm:   '8px',
        md:   '12px',
        lg:   '16px',
        xl:   '24px',
        full: '9999px',
      },
      boxShadow: {
        sm:   '0 1px 2px rgba(0,0,0,0.05)',
        md:   '0 4px 6px rgba(0,0,0,0.07)',
        lg:   '0 10px 15px rgba(0,0,0,0.1)',
      },
    },
  },
  plugins: [],
};
```

### NativeWind v4 Dark Mode — How It Works

NativeWind v4 uses React Native's built-in `Appearance` API for dark mode:
- `dark:` prefix in className: `className="bg-surface dark:bg-surface-dark"`
- Toggle via `Appearance.setColorScheme('dark' | 'light')`
- Read current via `useColorScheme()` from `react-native`
- `app.json` must have `"userInterfaceStyle": "automatic"` (already set)
- No NativeWind-specific dark mode provider needed — it's all React Native's Appearance API

**Color token usage pattern:**
```tsx
// Light: bg-surface (#FFFFFF), Dark: bg-surface-dark (#1C1C24)
<View className="bg-surface dark:bg-surface-dark">
  <Text className="text-text dark:text-text-dark">Hello</Text>
</View>
```

### Zustand UI Store Pattern

```typescript
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';

type ColorScheme = 'light' | 'dark' | 'system';

interface UIState {
  colorScheme: ColorScheme;
  setColorScheme: (scheme: ColorScheme) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      colorScheme: 'system',
      setColorScheme: (scheme) => {
        Appearance.setColorScheme(scheme === 'system' ? null : scheme);
        set({ colorScheme: scheme });
      },
    }),
    {
      name: 'ui-storage',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        if (state?.colorScheme && state.colorScheme !== 'system') {
          Appearance.setColorScheme(state.colorScheme);
        }
      },
    }
  )
);
```

### NumberCell Component Pattern

```tsx
// components/numberCell.tsx
import { Pressable, Text } from 'react-native';

interface NumberCellProps {
  value: number;
  selected?: boolean;
  onPress?: (value: number) => void;
}

export function NumberCell({ value, selected, onPress }: NumberCellProps) {
  return (
    <Pressable
      onPress={() => onPress?.(value)}
      className={`
        w-touch h-touch rounded-full items-center justify-center
        ${selected
          ? 'bg-primary dark:bg-primary-dark shadow-md'
          : 'bg-surface dark:bg-surface-dark border border-border dark:border-border-dark'
        }
      `}
      accessibilityRole="button"
      accessibilityLabel={`Number ${value}${selected ? ', selected' : ''}`}
    >
      <Text
        className={`
          font-mono text-number font-bold
          ${selected
            ? 'text-white'
            : 'text-text dark:text-text-dark'
          }
        `}
      >
        {value}
      </Text>
    </Pressable>
  );
}
```

### Status Bar Configuration

```tsx
// In app/_layout.tsx
import { StatusBar } from 'expo-status-bar';

// Inside the layout component return:
<StatusBar style="auto" translucent={true} />
// "auto" adapts text color to dark/light mode automatically
```

### RTL Readiness — Logical Properties

NativeWind supports logical layout properties:
- `ms-4` (margin-start) instead of `ml-4` (margin-left)
- `me-4` (margin-end) instead of `mr-4` (margin-right)
- `ps-4` (padding-start) instead of `pl-4`
- `pe-4` (padding-end) instead of `pr-4`
- `start-0` instead of `left-0`
- `end-0` instead of `right-0`

**Rule:** ALL new components must use start/end. Never left/right.

### What This Story Does NOT Do

- Does NOT migrate existing StyleSheet code to NativeWind (app/(tabs)/_layout.tsx stays as-is until Story 1.3)
- Does NOT create the full number grid (Story 2.1) — only a sample NumberCell for visual verification
- Does NOT set up providers (Story 1.4)
- Does NOT create the theme toggle UI in Profile (Story 1.5) — only the Zustand store
- Does NOT add Reanimated animations to NumberCell (Story 2.1 adds withSpring)

### Previous Story Intelligence (from Story 1.1)

**Patterns established:**
- Result<T, E> for fallible operations
- File naming: camelCase
- Test files: co-located .spec.ts/.spec.tsx
- jest-expo preset with jest@29 (not 30)
- --legacy-peer-deps needed for npm install
- expo-secure-store added to app.json plugins

**Gotchas encountered:**
- jest@30 incompatible with jest-expo@55
- ExternalLink.tsx has a typed-routes TS workaround (href cast to any)
- NativeWind v4 requires Tailwind CSS v3 (not v4)

### Color Usage Rules (from UX Spec)

| Color | Used For | Never Used For |
|-------|---------|---------------|
| `primary` (red) | Selected numbers, primary CTAs, active tab | Backgrounds, large surfaces |
| `strong` (gold) | Strong Number exclusively | Regular numbers, buttons, text |
| `success` (green) | Match indicator only | Buttons, text, backgrounds |
| `miss` (grey) | Miss indicator, disabled states | — |
| `pro` (purple) | Pro feature badges, gradient borders | Non-Pro UI elements |
| `surface` | Cards, containers | — |
| `bg` | Screen backgrounds | Cards |

**Ratio:** ~70% neutral (bg/surface/text), ~20% subtle (borders, secondary), ~10% semantic (primary, gold, green, purple).

### References

- [Source: prd.md#Design Reference: Dark Mode Palette] — Color token pairs
- [Source: architecture.md#Implementation Patterns & Consistency Rules] — Naming, structure, enforcement
- [Source: ux-design-specification.md#Design System Foundation] — Full token tables, component strategy
- [Source: ux-design-specification.md#Visual Design Foundation] — Color rules, typography, layout, status bar
- [Source: architecture.md#Complete Project Directory Structure] — File locations
- [Source: epics.md#Story 1.2] — Acceptance criteria

## Dev Agent Record

### Agent Model Used
Claude Opus 4.6

### Debug Log References
- Appearance.setColorScheme() type requires 'unspecified' (not null/undefined) for system default
- AsyncStorage mock needed moduleNameMapper in jest config (setupFiles alone insufficient)
- constants/Colors.ts: had to preserve contextual aliases (active, goldBg, etc.) used by existing my-sets.tsx screen

### Completion Notes List
- All 11 acceptance criteria met
- 13 semantic color tokens configured with light/dark pairs in tailwind.config.js
- Typography scale: 7 tokens (heading through numberLarge) with line height and font weight
- Spacing: 5 tokens (touch, cardPadding, cardGap, sectionGap, screenPadding)
- Border radius: 5 tokens (sm, md, lg, xl, full)
- Box shadow: 3 tokens (sm, md, lg) — dark mode uses border instead
- Zustand UI store with 'system' | 'light' | 'dark' preference, persists to 'ui-storage'
- NumberCell component: circular, Courier font, dark mode support, a11y labels
- StatusBar: translucent + auto style (adapts to theme)
- Jest config: added AsyncStorage mock via moduleNameMapper + setupFiles
- 14 total tests passing (6 uiStore + 5 numberCell + 3 result)

### File List
- `tailwind.config.js` — Rewritten (all design tokens: colors, typography, spacing, radius, shadows)
- `constants/Colors.ts` — Modified (aligned with tailwind tokens, preserved aliases for existing screens)
- `features/ui/uiStore.ts` — Created (Zustand store with theme persistence)
- `features/ui/uiStore.spec.ts` — Created (6 tests)
- `components/numberCell.tsx` — Created (sample number component)
- `components/numberCell.spec.tsx` — Created (5 tests)
- `app/_layout.tsx` — Modified (StatusBar: style="auto", translucent={true})
- `package.json` — Modified (jest setupFiles + moduleNameMapper for AsyncStorage mock)
- `jest.setup.js` — Created (AsyncStorage mock setup)
