# Storybook for React Native: version pin and dev-only entry (DS-4, #212)

D2 (Ivan, 2026-12-31) chose Storybook for React Native with
mitigations: pin the version against Expo 58 and verify first,
dev-only entry excluded from the production bundle, co-located
stories required in each primitive's definition of done, light/dark
+ RTL + font-scale global decorators. This records how DS-4 meets
them.

## Version pin

Exact devDependencies, no ranges: `@storybook/react-native` 11.0.1,
`storybook` 11.0.1 (the RN package's peer is `storybook ^11.0.0`;
upstream warns to align Storybook deps on one major),
`@gorhom/bottom-sheet` 5.2.14.

Compatibility with this repo (Expo ~58.1.5, React 19.3.0, React
Native 0.88.2): the RN package's peers are `react *`,
`react-native >=0.72.0`, `react-native-safe-area-context *` (have
~5.11.1), and optional `react-native-reanimated >=3` (have 4.7.1),
`react-native-gesture-handler >=2` (have ~3.3.0),
`@gorhom/bottom-sheet >=4`, `@react-native-community/slider`,
`@react-native-community/datetimepicker >=8`. Its own devDependencies
are React 19.3.0, React Native 0.88.1, jest-expo ~58 and
babel-preset-expo ^58 — it is built and tested against this stack.

The pair stays at 11.0.1 for now, and `.github/dependabot.yml` ignores both names so it
cannot be desynced by an automated bump (#279). As of 2027-01-02 there is nothing to
upgrade to as a pair: `storybook` is at 11.1.2 and `@storybook/react-native` is still at
11.0.1, so its peer range `storybook ^11.0.0` would accept 11.1.2 while leaving the
renderer a minor behind. The aligned bump happens in a hand PR when the RN package
publishes 11.1.x.

`@gorhom/bottom-sheet` is installed despite the optional peer
because `@storybook/react-native-ui` imports it directly; without it
the dev bundle cannot resolve. Slider/datetimepicker stay out:
v11 Controls (built in, like Actions; the ondevice addon packages
are deprecated) falls back to JavaScript inputs for them. The
Backgrounds panel is disabled in `.rnstorybook/main.ts` because each
story's decorator paints the DS canvas background itself.

All three are devDependencies: nothing in the shipped app imports
them, and the production bundle proof below shows they stay out.

Audit scope, disclosed (review round 1): `check:audit` runs
`npm audit --omit=dev`, so the ~110 added dev packages are outside
the CI audit gate and will not be advisory-checked there. A full
`npm audit` could not be run from the implementation sandbox —
the registry audit endpoint returns 403 there (policy), for the
full and the `--omit=dev` form alike — so there is no full-audit
result to record yet; the first full audit should be run where
the registry allows it, and a dev-scope allowlist ratchet for
`checkAudit.cjs` is the follow-up if Ivan wants the gate to cover
devDependencies permanently. Mitigations in place meanwhile:
exact pins, every added lockfile entry `dev: true`, no install
scripts in the `@storybook/*` / `@gorhom/*` subtree.

## Dev-only entry

Entry-point swapping, upstream's recommended Expo Router setup:
`STORYBOOK_ENABLED=true` (`npm run storybook`) makes
`withStorybook` in `metro.config.js` swap the app entry
(`expo-router/entry`) for `.rnstorybook/index.tsx`. No route, no
app-code conditional. The require is lazy — production Metro never
loads the Storybook package at all, so a production install without
devDependencies still bundles. Hardening (review round 1): the flag
is honoured only when `NODE_ENV !== 'production'` (a stray
`STORYBOOK_ENABLED=true` in a production/EAS environment is ignored
with a warning, not swapped in — consequence: the catalog runs via
the dev server only; `expo export` and production-profile builds
cannot embed it, which is the point, but a standalone catalog build
would need this guard revisited deliberately); telemetry is
disabled; and
`STORYBOOK_SERVER` defaults to `false`, because `withStorybook`
otherwise starts an unauthenticated channel server on :7007 bound
to all interfaces serving the story index — unused surface, since
the on-device UI needs no websocket host. The `storybook` npm
script sets the flag with unix shell syntax, like the repo's other
unix-only scripts (`check:edge`, `test:visual`); on Windows set
`STORYBOOK_ENABLED=true` in the environment and run `expo start`
directly. `.rnstorybook/index.tsx` calls `registerRootComponent`
explicitly because the swap replaces expo-router's registration
side effect, supplies the catalog's single
`GestureHandlerRootView` + `SafeAreaProvider` pair, and namespaces
Storybook's AsyncStorage keys with a `storybook:` prefix (the dev
entry shares the app's bundle id and storage database).

`.rnstorybook/storybook.requires.ts` is generated on every
Storybook start and committed, so a fresh clone typechecks before
Metro has run; it contains no absolute paths or host config.

## Global decorators

.rnstorybook/StoryEnvDecorator.tsx` renders scheme (Story/Light/Dark),
direction (Story/LTR/RTL) and font-scale (85–200%) toggles above
every story — in-decorator controls, so they work on device with no
web companion. They feed `StoryEnv`
(`design-system/stories/storyDecorator.tsx`): "Story" keeps the
story's baked light/dark/RTL matrix cell, the other choices
override it. That deep import is the boundary checker's one scoped
exception (a file directly in `.rnstorybook/` → one plain module
directly under `design-system/stories/`, anchored end to end so
traversal forms like `stories/../../primitives/Button` are deep
imports like any other). The decorator does not repeat the entry's
providers: stories render inside `StorybookUIRoot`, already under
the entry's `GestureHandlerRootView` + `SafeAreaProvider`, and a
nested safe-area provider would give `Screen` stories insets
relative to the story area instead of the device.

Font scale: React Native has no API to override the OS font scale,
so the decorator simulates it through a new `ThemeProvider`
`fontScale` prop that scales the typography tokens
(fontSize/lineHeight/letterSpacing) — the values the OS multiplier
acts on — while spacing and icon sizes stay fixed, as under OS
scaling. The app never passes it (default 1, token identity); OS
scaling still applies on top in the catalog, so percentages are
relative.

## Stories in the definition of done

`scripts/ci/checkDsStories.cjs` enforces it mechanically for
`design-system/primitives/`. It parses rather than substring-matches
(review round 1 reproduced fake/mislabeled stories, comment-only
title/registration, import-without-`MODULES`, and invisible
primitives against the first version): discovery is closed
(`primitives/` is flat; nested/lowercase/hyphenated/`.ts`-component
files fail instead of hiding), every named export must be a real
`story(render, mode, direction)` call with literal dark/RTL
arguments matching its name, the CSF meta must carry
`title: 'Primitives/<Name>'` and `component: <Name>` outside
comments, and registration is verified in all three places both
directions — namespace import, `MODULES` entry with the imported
alias, and `EXPECTED` pins naming exactly the story exports (which
also pin rendered node counts, so variant matrices cannot shrink
silently). It runs in CI through its Jest spec's real-tree
assertion, the same wiring as the boundary checker, since ci.yml
has no step for either; `npm run check:ds-stories` runs it
directly. Positive-control fixtures, including the review's
evasion reproductions, prove each rule can fail.

## Alternatives considered

- **Storybook as an Expo Router route** (`app/storybook.tsx`):
  embeds Storybook in the app bundle/navigation and needs the
  metro-specific wrapper with `enabled` stripping to keep
  production clean — a weaker exclusion story than never loading
  the package. Rejected; entry swapping is upstream's
  recommendation for Expo Router.
- **Globals/toolbar for scheme/RTL/font-scale**: the on-device UI
  has no toolbar; in-decorator toggles are reachable on device.
- **Removing per-story baked dark/RTL decorators** in favour of
  toggles only: loses the at-a-glance matrix and the render-smoke
  pins. Kept both; toggles override.
