# DS-8 slider adoption: gesture stack boundary exception

Date: 2027-01-01. Status: implemented in the DS-8 PR (#216);
profile-screen migration is post-proof work, not this PR.

## Decision

`Slider`/`RangeSlider` (#140/#102) move from
`features/sets/components/` into `design-system/primitives/` as-is:
same API, same gesture/snapping/clamping behavior, specs travel.
The gesture core becomes `SliderTrack` (internal composition piece,
not barrel-exported) and the compact filter switch becomes
`Toggle`. `ListRow`/`SwitchRow`/`SegmentedControl` are new DS-8
primitives (profile patterns; expressibility mapping in
`design-system/README.md`).

The DS boundary (DS-1) gains one scoped exception, mirroring
lucide-in-`icons.ts` and safe-area-in-`Screen.tsx`:

- `react-native-gesture-handler` only from
  `primitives/SliderTrack.tsx`.
- `react-native-reanimated` only from `primitives/SliderTrack.tsx`
  and `primitives/Toggle.tsx`.

Enforced in `scripts/ci/checkDsBoundary.cjs` (positive-control
fixtures in its spec) and `eslint.rtl.config.js`. At extraction
(#93) gesture-handler/reanimated join lucide/safe-area as peer
dependencies — the app already ships both at runtime, so no new
dependency enters the bundle.

## Why not rewrite the slider on RN core

Sheet (DS-7) and Skeleton (DS-6) avoided reanimated because RN
core Animated covered fade/pulse. A pan-gesture slider is the
opposite case: the adopted code's value is its worklet gesture,
snapping and commit-on-release behavior, already reviewed in
#102/#140. Rewriting it on PanResponder/Animated to keep the
boundary pure would be a re-spec with new gesture bugs — exactly
what #216 forbids ("adopt as-is, don't re-spec"). The exception is
scoped to the two files that need it; every other primitive stays
react/react-native-only, and SegmentedControl's indicator uses RN
Animated for that reason.

## Boundary compliance changes (the only behavior deltas)

- Theme: `lib/theme` reads become DS `useTheme()` (same tokens).
- i18n: localized accessible names/captions are injected props
  (functions of the formatted value, live during a drag). English
  defaults are the adopted strings; `guruFilterCards` passes its
  `t()` strings, so localized names are unchanged.
- Haptics: expo-haptics stays app-side; `guruFilterCards` wraps
  `onToggle` to keep the adopted selection haptic.
- Token rounding: Toggle motion 180ms -> `motion.base`,
  RangeSlider gap 6 -> `spacing.sm`, Min/Max captions -> caption
  step, muted label tones -> `secondary` (AA).
- A11y completion: `accessibilityValue` + increment/decrement
  actions on the adjustable track (previously hear-only).

## Consequences

- `features/sets/components/{slider,rangeSlider,customSlider,
  filterToggle}.tsx` and their specs are deleted; the sole caller
  (`guruFilterCards`) imports from the barrel. Inline-style
  baseline drops 153/60 -> 150/58 (the two moved files' entries);
  the lint-ratchet entry for the slider's set-state-in-effect
  renames to the new path, count unchanged (101). The worklet
  ESLint exemption in `eslint.config.js` follows the code to
  `SliderTrack.tsx`.
- Two switch visuals coexist: `Toggle` (custom, filter cards) and
  `SwitchRow`'s platform RN Switch (settings/profile). Unifying
  them is a migration decision for Ivan, not an adoption side
  effect.
