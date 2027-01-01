# DS Sheet on RN Modal, not @gorhom/bottom-sheet (DS-7, #213)

Date: 2027-01-01. Status: implemented in the DS-7 PR (Sheet +
delete-confirm migration); visual-parity screenshots (light/dark,
EN/HE) still need a device pass before #213 closes.

## Decision

`design-system/primitives/Sheet.tsx` composes React Native's
`Modal` (transparent, fade, `onRequestClose`) with the `overlay`
backdrop token, children composition, a required
`accessibilityLabel` announced on open, `accessibilityViewIsModal`,
and reduced-motion respect (`animationType: 'none'` while reduced
motion is on or not yet known). No new runtime dependency.

Geometry/scroll contract (review round 1): `bottom` is full-bleed
(top radius `radius.xl`, top border — delete-confirm shell).
`center` insets the backdrop `spacing.xxl` on every side and
shrink-wraps the sheet centered at `radius.lg` (card-info, set-card
menu, number-detail geometry; number-detail's radius 18 rounds to
lg at its migration). Per-shell recipes: language stretch =
`style={{ width: '100%' }}`; card-info cap = `maxWidth: 310` in
style; menu floor = `minWidth: 200`; number-detail =
`style={{ width: 300 }}` + `maxHeight="80%"` (a prop — style
maxHeight is clamped, never silently overridden). Tall sheets use
`scroll`: children in a ScrollView bounded by `maxHeight`, close
row fixed above it, bottom padding/inset on the scroll content —
the recipe DS-5's upgrade proof builds on. Sheet's style clamp is
its own list (Card's plus position/insets/zIndex/pointerEvents/
flex-family/alignSelf/maxHeight): placement is the variant, so
Card's external-layout keys must not leak onto a modal surface.

## Why not @gorhom/bottom-sheet

- It is currently a **devDependency** (5.2.14, pinned for the
  Storybook UI, DS-4). Using it in Sheet moves it to runtime
  `dependencies` and adds it to the DS extraction peer set (#93),
  alongside its gesture-handler/reanimated peers.
- The DS boundary (DS-1) allows `design-system/` to import only
  `react`, `react-native`, itself, lucide in `icons.ts`, and
  safe-area-context in `Screen.tsx`. Gorhom would need a third
  scoped exception in `scripts/ci/checkDsBoundary.cjs` + ESLint,
  weakening the extraction story for one primitive.
- The issue asks for a modal shell — children, `onClose`, backdrop
  token, reduced motion, screen-reader focus/label — and every
  existing shell (delete confirm, language select, card info,
  number detail, set-card menu) is already RN `Modal` + fade over
  `overlay`. None uses drag gestures or snap points. Gorhom's
  value (gesture-driven sheets) is not required by #213 or the
  DS plan, and adopting it would change motion/gesture behavior
  during a parity migration.
- Safe-area: Sheet does not import safe-area-context (Screen-only
  boundary). The home-indicator inset is injected as the
  `bottomInset` number prop, like mode/direction are injected into
  ThemeProvider.

## Consequences / revisit triggers

- No drag-to-dismiss, snap points, or keyboard-aware sheet
  resizing. Backdrop press, Android back / web Escape, an optional
  labelled close button (`closeLabel`), or a labelled backdrop
  (`backdropLabel`) are the dismiss paths; a sheet with none of
  those must carry a labelled way out in its children.
- Revisit if a product surface needs gesture sheets (e.g. a
  draggable filter sheet): that is a deliberate dependency +
  boundary-exception decision with bundle impact measured, not a
  silent swap behind the same API — `visible`/`onClose` would
  likely become imperative refs, an API break to schedule.
- Device pass before #213 closes: light/dark × EN/HE screenshots
  plus VoiceOver/TalkBack checks — focus trap inside the sheet,
  labelled-backdrop reachability, focus return to the trigger on
  close, and whether the announced label double-reads against the
  visible heading. None of that is claimed proven by specs.
- First migration: `features/sets/components/deleteConfirmSheet.tsx`
  (smallest shell, one caller, existing spec). Content and its
  exact 20/22/34 padding are unchanged, so parity is by
  construction; rounding to the spacing scale is a later,
  deliberate visual change. Centered shells (language, card info,
  set-card menu, number detail) migrate in later passes.
