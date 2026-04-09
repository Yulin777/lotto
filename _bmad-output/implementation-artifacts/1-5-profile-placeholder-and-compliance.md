# Story 1.5: Profile Placeholder & Compliance

Status: done

## Story

As a user,
I want to see that this is a utility app with proper disclaimers and basic settings,
So that I trust the app and it complies with App Store policies.

## Acceptance Criteria

1. **AC1:** Profile tab displays a placeholder profile screen with a settings section
2. **AC2:** A dark/light/system mode toggle is visible in settings and functional (updates Zustand theme preference via `useUIStore`, app re-renders with new theme)
3. **AC3:** User's auth status is shown: "Guest account" for anonymous users (uses `useAuth().isAnonymous`)
4. **AC4:** A disclaimer is visible: "This app does not sell lottery tickets or facilitate gambling. It is a personal analytics and set management tool."
5. **AC5:** All user-facing copy avoids gambling-suggestive language (no "win", "predict", "improve your odds")
6. **AC6:** App layout uses logical properties (start/end) for RTL readiness — no `left`/`right` in new NativeWind classes
7. **AC7:** App version displayed in profile screen
8. **AC8:** Tests verify: theme toggle updates store, auth status renders correctly for anonymous users, disclaimer text present

## Tasks / Subtasks

- [ ] Task 1: Rewrite ProfileScreen with full UI (AC: #1, #3, #4, #5, #6, #7)
  - [ ] 1.1 Replace placeholder in `features/profile/profileScreen.tsx` with full profile layout
  - [ ] 1.2 Auth status section: show "Guest account" when `useAuth().isAnonymous` is true, user email when authenticated. While `isLoading` is true, show a subtle placeholder (e.g., muted "Loading..." text or empty space — no spinner).
  - [ ] 1.3 Optional "Sign in to sync across devices" secondary button (placeholder — navigates nowhere yet, Epic 8)
  - [ ] 1.4 Settings section container with theme toggle (Task 2)
  - [ ] 1.5 App version display using `expo-constants` (`Constants.expoConfig?.version`)
  - [ ] 1.6 Disclaimer section at bottom: bodySmall, textMuted color, in a soft card
  - [ ] 1.7 Use `ScrollView` for content (future settings will grow)
  - [ ] 1.8 All NativeWind classes use `start`/`end`/`ms-`/`me-`/`ps-`/`pe-` — never `left`/`right`/`ml-`/`mr-`/`pl-`/`pr-`
  - [ ] 1.9 Notifications row in Settings card: label "Notifications" + "Coming soon" muted text, disabled state (placeholder for Epic 10)
- [ ] Task 2: Theme toggle component (AC: #2)
  - [ ] 2.1 Create `features/profile/themeToggle.tsx` — 3-option segmented control: Light, Dark, System
  - [ ] 2.2 Read current value from `useUIStore().colorScheme`
  - [ ] 2.3 On press: call `useUIStore().setColorScheme(scheme)` — already handles `Appearance.setColorScheme` + persist
  - [ ] 2.4 Active segment uses `primary` color, inactive uses `surface`/`border`
  - [ ] 2.5 Touch targets >= 44px, accessibilityRole="radiogroup" on container, accessibilityRole="radio" on each option
- [ ] Task 3: Update barrel export (AC: #1)
  - [ ] 3.1 Ensure `features/profile/index.ts` exports ProfileScreen (already does) + ThemeToggle if needed externally
- [ ] Task 4: Write tests (AC: #8)
  - [ ] 4.1 `features/profile/profileScreen.spec.tsx` — Test renders "Guest account" when `useAuth` returns `isAnonymous: true`
  - [ ] 4.2 `features/profile/profileScreen.spec.tsx` — Test renders user email when `useAuth` returns `isAnonymous: false` with user.email
  - [ ] 4.3 `features/profile/profileScreen.spec.tsx` — Test disclaimer text is present and exact
  - [ ] 4.4 `features/profile/themeToggle.spec.tsx` — Test pressing "Dark" calls `setColorScheme('dark')`
  - [ ] 4.5 `features/profile/themeToggle.spec.tsx` — Test active state reflects current `colorScheme` from store
- [ ] Task 5: Verify everything works
  - [ ] 5.1 Run `npx tsc --noEmit` — clean
  - [ ] 5.2 Run `npx jest --passWithNoTests` — all pass
  - [ ] 5.3 Visually confirm: no `left`/`right` in new NativeWind classes (grep check)
  - [ ] 5.4 Visually confirm: no prohibited words in user-facing strings

## Dev Notes

### CRITICAL: Existing Code to Reuse — DO NOT Recreate

1. **`features/ui/uiStore.ts`** — Already has `useUIStore` with `colorScheme` ('light' | 'dark' | 'system'), `setColorScheme()`, persist middleware with AsyncStorage, and `onRehydrateStorage` that calls `Appearance.setColorScheme`. Import and use — do NOT create a new store or duplicate theme logic.

2. **`features/auth/authProvider.tsx`** — Already exports `useAuth()` hook with `{ session, user, isLoading, isAnonymous }`. Import from `@/features/auth`.

3. **`app/(tabs)/profile.tsx`** — Already a thin wrapper with ErrorBoundary. Do NOT modify this file.

4. **`features/profile/index.ts`** — Already re-exports `ProfileScreen`. Update only if adding new public exports.

5. **Design tokens in `tailwind.config.js`** — Use existing semantic tokens: `bg`, `surface`, `text`, `textSecondary`, `textMuted`, `border`, `primary`. Dark mode via `dark:` prefix.

### ProfileScreen Layout Structure

```
ScrollView (flex-1, bg-bg dark:bg-bg-dark)
├── SafeAreaView edges={['top']}
│   ├── Header: "Profile" (text-heading)
│   ├── Auth Status Card (surface, rounded-md, p-cardPadding)
│   │   ├── User icon + "Guest account" or email
│   │   └── [Sign in to sync] (secondary, muted — placeholder only)
│   ├── Settings Card (surface, rounded-md, p-cardPadding, mt-sectionGap)
│   │   ├── "Settings" label (text-subheading)
│   │   ├── Theme row: label + ThemeToggle
│   │   └── Notifications row: placeholder "Coming soon" (disabled)
│   ├── App Info (mt-sectionGap)
│   │   └── "Version X.Y.Z" (text-bodySmall, textMuted)
│   └── Disclaimer Card (mt-sectionGap, bg-surface, p-cardPadding)
│       └── Disclaimer text (text-bodySmall, textMuted)
```

### ThemeToggle Pattern

```typescript
// features/profile/themeToggle.tsx
import { View, Pressable, Text } from 'react-native';
import { useUIStore, type ColorScheme } from '@/features/ui/uiStore';

const options: { label: string; value: ColorScheme }[] = [
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
  { label: 'System', value: 'system' },
];

export function ThemeToggle() {
  const { colorScheme, setColorScheme } = useUIStore();
  return (
    <View accessibilityRole="radiogroup" className="flex-row ...">
      {options.map((opt) => (
        <Pressable
          key={opt.value}
          accessibilityRole="radio"
          accessibilityState={{ checked: colorScheme === opt.value }}
          onPress={() => setColorScheme(opt.value)}
          className={`... ${colorScheme === opt.value ? 'bg-primary dark:bg-primary-dark' : 'bg-surface dark:bg-surface-dark'}`}
          style={{ minHeight: 44 }}
        >
          <Text className={colorScheme === opt.value ? 'text-white' : 'text-text dark:text-text-dark'}>
            {opt.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
```

### App Version Access

```typescript
import Constants from 'expo-constants';
const version = Constants.expoConfig?.version ?? '0.0.0';
```

`expo-constants` is already installed (comes with Expo SDK 55).

### RTL Readiness — Logical Properties

NativeWind supports logical properties via Tailwind:
- `ms-4` (margin-start) instead of `ml-4`
- `me-4` (margin-end) instead of `mr-4`
- `ps-4` (padding-start) instead of `pl-4`
- `pe-4` (padding-end) instead of `pr-4`
- `start-0` instead of `left-0`
- `end-0` instead of `right-0`
- `text-start` instead of `text-left`

Symmetric classes like `mx-4`, `px-4`, `items-center` are already RTL-safe.

### Compliance Language Rules

**Prohibited in ANY user-facing string:**
- "win", "winning", "winner"
- "predict", "prediction"
- "improve your odds", "better chances"
- "winning strategy", "beat the lottery"

**Required framing:**
- "track", "analyze", "manage"
- "historical data", "personal analytics"
- "set management tool"

### Testing Approach

Mock both `useAuth` and `useUIStore`:

```typescript
jest.mock('@/features/auth', () => ({
  useAuth: jest.fn(),
}));

jest.mock('@/features/ui/uiStore', () => ({
  useUIStore: jest.fn(),
}));
```

For ThemeToggle tests, mock `useUIStore` to return `{ colorScheme, setColorScheme: mockFn }` and verify `setColorScheme` called with correct value on press.

### What This Story Does NOT Do

- Does NOT implement sign-in/OAuth flow (Epic 8)
- Does NOT add notification settings functionality (Epic 10)
- Does NOT create new Zustand stores — uses existing `useUIStore`
- Does NOT modify auth provider — only reads from `useAuth()`
- Does NOT add analytics events (Epic 7)

### Previous Story Intelligence (from Stories 1.1–1.4)

**Patterns established:**
- NativeWind dark mode with `dark:` prefix classes
- Zustand persist with AsyncStorage + `createJSONStorage` (features/ui/uiStore.ts)
- Co-located tests with `.spec.ts/.spec.tsx` extension
- Feature module structure: `features/{domain}/index.ts` barrel export
- ErrorBoundary per-screen in route wrappers
- jest-expo preset, AsyncStorage mock via moduleNameMapper
- `--legacy-peer-deps` needed for npm install
- Try-catch around `Appearance.setColorScheme` calls
- `useAuth()` hook: `{ session, user, isLoading, isAnonymous }`

**Code review fixes applied in previous stories:**
- try-catch around `Appearance.setColorScheme` calls
- componentDidCatch added to ErrorBoundary
- Sequential SecureStore writes with cleanup on failure
- Null guard on signInAnonymously response
- `initialized` flag to prevent stale onAuthStateChange overwrites

### Architecture Compliance

- **Feature owns its code:** Profile logic in `features/profile/`, theme store in `features/ui/`
- **Thin route wrappers:** `app/(tabs)/profile.tsx` just wraps `<ErrorBoundary><ProfileScreen /></ErrorBoundary>`
- **No auth tokens in UI:** Only read `isAnonymous` and `user.email` — never session/tokens
- **Three-domain storage:** Theme in Zustand/AsyncStorage (already done), auth in SecureStore (done)

### References

- [Source: prd.md#App Store Compliance] — Prohibited/required language
- [Source: prd.md#FR53] — Profile and settings management
- [Source: prd.md#FR61-FR63] — Theme toggle, consistent appearance, RTL readiness
- [Source: prd.md#FR64-FR65] — Disclaimer and compliance copy
- [Source: architecture.md#Zustand Store Structure] — Theme preference pattern
- [Source: ux-design-specification.md#Profile Screen] — Layout, states, components
- [Source: ux-design-specification.md#Accessibility] — Touch targets, screen reader labels
- [Source: epics.md#Story 1.5] — Acceptance criteria

## Dev Agent Record

### Agent Model Used
Claude Opus 4.6

### Debug Log References
- `contentContainerClassName` not in ScrollView TS types — moved padding to ScrollView's `className`
- `getByRole('radiogroup')` not supported in @testing-library/react-native — used `getByLabelText` + `accessibilityState` instead

### Completion Notes List
- ProfileScreen with auth status card (Guest/email/loading states), settings, version, disclaimer
- ThemeToggle segmented control wired to existing useUIStore (Light/Dark/System)
- Notifications placeholder row with "Coming soon" disabled state
- All NativeWind classes use logical properties (no left/right)
- No prohibited compliance language in any user-facing string
- 8 tests: 5 ProfileScreen (guest, email, disclaimer, version, loading) + 3 ThemeToggle (dark press, light press, active state)

### File List
- `features/profile/profileScreen.tsx` — Rewritten (full profile UI)
- `features/profile/themeToggle.tsx` — Created (3-option segmented control)
- `features/profile/profileScreen.spec.tsx` — Created (5 tests)
- `features/profile/themeToggle.spec.tsx` — Created (3 tests)
