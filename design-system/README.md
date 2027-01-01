# Design system

In-app first (#85), extract later (#93). Decision record:
`docs/decisions/2027-01-01-design-system.md` (D1-D6).

## Boundary rules (lint-enforced, DS-1)

- App code imports the DS only via the barrel: `@/design-system`.
  Deep imports (`@/design-system/tokens/...`) are banned.
- `design-system/` imports only `react`, `react-native`,
  `lucide-react-native` (only in `icons.ts`), and itself via relative paths.
  Never `features/`, `app/`, `lib/`, stores, i18n, or navigation.
- Enforcement: ESLint `no-restricted-imports` in `eslint.rtl.config.js`
  (the `npm run lint` gate) plus `scripts/ci/checkDsBoundary.cjs`, whose
  spec ships positive-control fixtures proving the guard can fail.
- `lib/theme.ts` is a transition shim re-exporting DS tokens/theme for
  unmigrated screens. It shrinks as screens migrate and is deleted in DS-9.

## Tokens

Semantic colors verbatim from the pre-DS theme; spacing/radius/typography/
shadow/motion/layers/icon-size scales in `tokens/scales.ts`. All lengths are
unitless dp; line-height ratios are stored in source (D1). Half-step type
sizes 13.5/12.5 are named steps (D4). Flat card default, shadow opt-in (D6).

## Theming

`ThemeProvider` takes an injected `mode` + `onModeChange`; the DS owns no
store. `useTheme()` returns colors plus every scale. The app wires its UI
store into the provider in `app/_layout.tsx`.
