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

`@gorhom/bottom-sheet` is installed despite the optional peer
because `@storybook/react-native-ui` imports it directly; without it
the dev bundle cannot resolve. Slider/datetimepicker stay out:
v11 Controls (built in, like Actions; the ondevice addon packages
are deprecated) falls back to JavaScript inputs for them. The
Backgrounds panel is disabled in `.rnstorybook/main.ts` because each
story's decorator paints the DS canvas background itself.

All three are devDependencies: nothing in the shipped app imports
them, and the production bundle proof below shows they stay out.

## Dev-only entry

Entry-point swapping, upstream's recommended Expo Router setup:
`STORYBOOK_ENABLED=true` (`npm run storybook`) makes
`withStorybook` in `metro.config.js` swap the app entry
(`expo-router/entry`) for `.rnstorybook/index.tsx`. No route, no
app-code conditional. The require is lazy — production Metro never
loads the Storybook package at all, so a production install without
devDependencies still bundles, and telemetry is disabled for the
dev tool. `.rnstorybook/index.tsx` calls `registerRootComponent`
explicitly because the swap replaces expo-router's registration
side effect.

`.rnstorybook/storybook.requires.ts` is generated on every
Storybook start and committed, so a fresh clone typechecks before
Metro has run; it contains no absolute paths or host config.

## Global decorators

`.rnstorybook/StoryEnvDecorator.tsx` (outside `design-system/`, so
it can supply the `SafeAreaProvider` that `Screen` requires and the
boundary bars from the DS) renders scheme (Story/Light/Dark),
direction (Story/LTR/RTL) and font-scale (85–200%) toggles above
every story — in-decorator controls, so they work on device with no
web companion. They feed `StoryEnv`
(`design-system/stories/storyDecorator.tsx`): "Story" keeps the
story's baked light/dark/RTL matrix cell, the other choices
override it. That deep import is the boundary checker's one scoped
exception (`.rnstorybook/` → `design-system/stories/*` only).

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
`design-system/primitives/`: sibling `*.stories.tsx` with a CSF
title, at least three stories including dark and RTL variants, and
registration in the render-smoke spec (which pins exact story names
and rendered node counts, so variant matrices cannot shrink
silently). It runs in CI through its Jest spec's real-tree
assertion, the same wiring as the boundary checker, since ci.yml
has no step for either; `npm run check:ds-stories` runs it
directly. Positive-control fixtures prove each rule can fail.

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
