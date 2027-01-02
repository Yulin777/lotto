# Dependency pinning and legacy-peer-deps (#70)

Date: 2027-01-02. Status: implemented in the #70 PR (`.npmrc` removed,
lockfile regenerated without the flag).

## legacy-peer-deps: removed

`.npmrc` carried `legacy-peer-deps=true`, so peer dependencies were never
installed or checked, and the lockfile was generated under that mode:
`npm ci` without the flag failed with peer packages "Missing … from lock
file" (`@react-native/babel-preset`, `@react-native/metro-config`, the
`@babel/plugin-transform-react-jsx-*` / `regenerator` plugins, and their
nested `flow-parser`/`flow-estree`).

Trial result: regenerating the lockfile without the flag adds exactly those
10 peer packages and changes **no** existing version (1440 -> 1450 lock
entries, 0 removed, 0 version-changed). Resolution succeeds with peer
checking on; the only warnings are Storybook's optional `@storybook/react`
peer, which npm reports and tolerates. So the flag was historical, not
load-bearing, and is removed rather than documented as deliberate. If a
future peer conflict is genuinely upstream-blocked, re-adding the flag
needs a note here naming the package and why.

## Pinning policy

Mixed pinning is the policy, not an accident to align mechanically:

- **Expo packages (`expo`, `expo-*`) and the RN native libraries Expo
  versions alongside them (`react-native-gesture-handler`,
  `react-native-safe-area-context`, `react-native-screens`,
  `@shopify/flash-list`): `~`** — Expo's own convention; `expo install`
  writes these, and SDK compatibility is per-minor.
- **Exact pins: the native/DS-sensitive set** — `react`, `react-dom`,
  `react-native`, `react-native-reanimated`, `react-native-worklets`,
  `react-native-svg`, `react-native-webview`, AsyncStorage, NetInfo,
  `@supabase/supabase-js`, and the dev-only Storybook set
  (`storybook`, `@storybook/react-native`, `@gorhom/bottom-sheet`).
  These move only in a reviewed PR (see the Dependabot ignore rules for
  the ones that must wait on an SDK), never by range drift.
- **Toolchain pins follow their upstream**: `jest`/`jest-expo` and
  `typescript` (plus the `typescript-7` alias) on `~`, `@types/react` on
  `~`, `@types/jest` exact — these move with the SDK/compiler, not by
  range drift.
- **`^` for the rest** — pure-JS libraries where a minor is expected to be
  safe and Dependabot proposes the bump for review anyway.

The lockfile is the reproducibility guarantee in all three cases; ranges
only decide what Dependabot may propose.
