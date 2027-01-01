# Design system

In-app first (#85), extract later (#93). Decision record:
`docs/decisions/2027-01-01-design-system.md` (D1-D6).

## Boundary rules (lint-enforced, DS-1)

- App code imports the DS only via the barrel: `@/design-system`.
  Deep imports (`@/design-system/tokens/...`) are banned. One scoped
  exception (DS-4): a file directly in `.rnstorybook/` may deep-import
  one plain module directly under `design-system/stories/`
  (stories-only env context, never in the barrel; the exception is
  anchored, so traversal forms fail); primitives/tokens still go
  through the barrel there.
- `design-system/` imports only `react`, `react-native`,
  `lucide-react-native` (only in `icons.ts`),
  `react-native-safe-area-context` (only in `primitives/Screen.tsx`,
  DS-3), the adopted slider gesture stack
  (`react-native-gesture-handler` only in `primitives/SliderTrack.tsx`,
  `react-native-reanimated` only in `SliderTrack.tsx`/`Toggle.tsx`,
  DS-8), and itself via relative paths. Lucide, safe-area and the
  gesture stack are peer deps at extraction (#93); see
  `docs/decisions/2027-01-01-ds8-slider-adoption.md`.
  Never `features/`, `app/`, `lib/`, stores, i18n, or navigation.
- Enforcement: ESLint `no-restricted-imports` in `eslint.rtl.config.js`
  (the `npm run lint` gate) plus `scripts/ci/checkDsBoundary.cjs`, whose
  spec ships positive-control fixtures proving the guard can fail.
  The checker also bans computed `require()`/`import()` specifiers
  in non-spec code (variable/concatenation/template substitution),
  which would otherwise evade the deep-import ban by indirection.
- App-side lucide ban (DS-9, #217; D3): no file outside
  `design-system/icons.ts` imports `lucide-react-native` — app code
  and specs consume glyphs through `icons.*` from the barrel
  (`CircleAlert` joined the curated set for the stale-results
  banner). `jest.mock('lucide-react-native', ...)` in specs is not
  an import and stays legal: it mocks the one module `icons.ts`
  re-exports. Enforced by the ESLint gate above plus the boundary
  checker (`app-lucide-outside-icons`), both with positive-control
  fixtures, and both cover `e2e/` and `scripts/` too (tooling has
  no glyph business; fixture strings naming the package are not
  imports). A `node_modules/lucide-react-native` path segment in a
  relative/alias specifier counts as importing the package — the
  checker half catches that spelling, which ESLint patterns
  cannot express.
- `lib/theme.ts` is a transition shim re-exporting DS tokens/theme for
  unmigrated screens. It was slated for deletion in DS-9, but 74
  files still import it and most screens are unmigrated, so it
  stays until migration actually empties it; DS-9 does not claim
  otherwise.

## Tokens

Semantic colors verbatim from the pre-DS theme; spacing/radius/typography/
shadow/motion/layers/icon-size scales in `tokens/scales.ts`. All lengths are
unitless dp; line-height ratios are stored in source (D1). Half-step type
sizes 13.5/12.5 are named steps (D4). Flat card default, shadow opt-in (D6).

## Theming

`ThemeProvider` takes an injected `mode` + `onModeChange`; the DS owns no
store. `useTheme()` returns colors plus every scale. The app wires its UI
store into the provider in `app/_layout.tsx`.

## Primitives (DS-2 #210, DS-3 #211, DS-6 #215, DS-7 #213, DS-8 #216)

`Text`, `Button`, `IconButton`, plus the `Icon` wrapper for the curated
lucide set (D3). Composition-first: children/icon slots, variant props,
no `iconName` strings. D3 curation is enforced on both sides since DS-9: inside the DS by
boundary lint, and app-side by the lucide ban above — glyphs come
through `icons.*` or not at all.

- `Text variant tone align weight` — type-scale step + semantic tone +
  logical alignment (`start` default, follows injected direction).
  Nested Text inherits variant/tone/align/weight from the nearest
  ancestor Text (a surrounding Button's label tone is only the
  fallback when no ancestor Text set one). Font scaling is always respected:
  `allowFontScaling`/`adjustsFontSizeToFit`/`minimumFontScale` and
  press handlers are not part of the API (pressable text is
  Button/IconButton). Tones: `default|secondary|danger|success|accent|
  onPrimary`. There is no `muted` tone — `textMuted` is 2.92:1 light /
  3.50:1 dark on bg, below AA even for large text in light; readable
  secondary text uses `secondary`. `success` is 4.10:1 in light:
  large text / status / icons only there, not body copy (AA in dark).
  Both pinned by the tone-contrast spec.
- `Button variant size disabled loading icon iconPosition` — variants
  `primary|secondary|ghost|destructive`, sizes `sm|md|lg` (lg steps
  the label to `heading`), role/state built in, label derived from
  string/number children (element children require an explicit
  `accessibilityLabel`; an empty/zero-width explicit label falls back
  to the derived string label, and a name with no fallback throws in
  dev), >=44pt
  target guaranteed at every size. Icon slot and element children
  inherit the variant's label tone by default. Loading shows a spinner
  in the fixed-size icon slot (no layout shift); swap the label too
  ("Saving…") — TalkBack largely ignores the busy state.
- `IconButton icon accessibilityLabel variant size directional` —
  `accessibilityLabel` is a required prop (type-enforced; empty names
  throw in dev), >=44pt square target guaranteed by the box itself at
  every size.
- `Icon icon size tone directional` — size tokens 16/20/24, theme tone
  by default (Button label tone when composed inside one), decorative
  for assistive tech (the name lives on the surrounding control).
  `directional` glyphs (chevrons/arrows) mirror in RTL; the flip lives
  on a wrapper View, never on the lucide glyph (lucide spreads props
  onto every SVG path).
- Variant contrast: destructive is `danger` on `dangerSubtle` with a
  full-strength `danger` border; ghost label is `accent`. Both meet
  WCAG AA in light and dark, resting and pressed — pressed feedback
  is scale (0.98), not opacity, because opacity composites the label
  below AA. Secondary's border edge is below 3:1 boundary contrast,
  accepted and documented in `buttonVariants.ts`. Primitive-local
  constants (heights, pressed scale, disabled opacity, border width)
  are named in `buttonVariants.ts`.
- `style` props are layout escape hatches only (flex sizing, margins,
  position, `display` for conditional hiding, enlarging dims on
  Button). Every size/visual key is omitted from their types and
  clamped after caller style at runtime — per-side/per-corner border
  width/color/radius, background fill/image, shadow/elevation,
  filter/outline/opacity/transform, internal icon+label arrangement,
  and on Text the font/text keys (`fontStyle`, `textDecoration*`,
  `textShadow*`, background, transform included) — so neither typing
  nor a cast can shrink the >=44pt target or override variant/type
  visuals. One key list per primitive in
  `primitives/layoutStyle.ts` drives both the `Omit` and the runtime
  clamp, so they cannot drift (round-3 sibling-key leak). Completeness
  is pinned in `primitives/layoutStyle.spec.ts` against independent
  literal lists (plus type-level allowed-key pins), so shrinking a list
  or an RN upgrade adding a style key fails tests/typecheck until the
  key is deliberately classified (round 4). Pressed scale is applied
  after the clamp and still wins while pressed.

DS-3 layout primitives (#211), same style-clamp discipline:

- `Card variant borderTone clip padding gap` — non-pressable
  container (pressable cards compose a Pressable outside); `outline`
  flat default (border+`surface`, radius lg), `elevated` shadow
  opt-in (D6), `borderTone="strong"` for pinned/emphasis shells,
  `clip` for overflow-hidden shells; padding/gap from spacing
  tokens. Off-scale shell values round to the nearest token at
  migration (padding 20 -> xl/lg, radius 14 -> lg) — the DS-5 proof
  verifies each shell; that rounding is the deliberate D6/scale
  consolidation, not a silent redesign.
- `Screen header scroll keyboardAvoiding edges padding gap` — owns
  safe-area insets, `bg` background and an optional header slot
  (same horizontal padding as content); no navigation/store reads.
  Logical `start`/`end` edges map through the injected direction.
  Scroll and keyboard-avoiding are opt-in (Android keyboard behavior
  is a no-op wrapper). Requires an ancestor `SafeAreaProvider`;
  DS-4's catalog must supply one from outside `design-system/`.
- `Stack` / `Row gap align justify wrap` — gap-token-only spacing, no
  margin/padding props or style keys: the parent owns spacing.
  `align`/`justify` are closed enums.
- `SectionLabel action` — caption/600/secondary, header role,
  optional trailing action slot, no uppercase transform (Hebrew).
- `Divider orientation inset` — hairline in `border`, decorative for
  accessibility (hidden from screen readers).

DS-6 status/feedback primitives (#215), same style-clamp discipline
(Chip shares Button's pinned list and EmptyState shares Stack's by
reference; Badge/Skeleton have sibling shrink-wrap lists differing
only in `alignSelf` — all pinned in layoutStyle.spec.ts):

- `Chip selected role disabled icon iconPosition` — selectable pill
  for filter/time-range selectors. `selected` drives visuals and
  accessibility state automatically (`button` role → `selected`,
  `radio` role → `checked` for one-of-many ranges). Selected is
  primary fill (AA both schemes), unselected surface + secondary
  label; >=44pt target even though today's app chips are ~32pt —
  migration grows the target, not the label. `role="radio"` chips
  must sit in a caller-owned `radiogroup` container.
- `Badge tone icon` — non-interactive status pill
  (`neutral|primary|accent|success|danger|strong`), no press/role
  in the API. Success/strong labels are default text on the subtle
  fill because the tone color fails AA there in light; the
  full-strength tone carries border + icon. No live region.
- `EmptyState icon title body action` — centered zero-data
  composition; title is a header, icon circle decorative
  (secondary tone by default). Parity note: unlike Chip/Badge it
  takes no `accessibilityLabel` — title/body are the text.
- `Skeleton shape width height` — loading placeholder in the
  `skeleton` token, decorative for assistive tech, pulse respects
  OS reduced motion live (RN core Animated; reanimated stays
  app-side). Dims are props, not style.

DS-7 modal primitive (#213), same style-clamp discipline, with
its own pinned list (not Card's — placement keys are clamped):

- `Sheet visible onClose accessibilityLabel placement padding gap
  maxHeight scroll bottomInset elevated dismissOnBackdropPress
  closeLabel backdropLabel` — children composition over RN
  `Modal`, not @gorhom/bottom-sheet (dev-only Storybook dep;
  runtime use would need a boundary exception + extraction peers
  — decision record `docs/decisions/2027-01-01-sheet-modal.md`).
  Geometry contract: `placement="bottom"` (default) is full-bleed
  with radius.xl top corners (delete-confirm shell);
  `placement="center"` insets the backdrop spacing.xxl on every
  side and shrink-wraps the sheet centered at radius.lg
  (card-info/menu/number-detail geometry; the language shell's
  stretch is `style={{ width: '100%' }}`, caps are `maxWidth` in
  style, number-detail's height cap is `maxHeight="80%"` — a
  prop, style maxHeight is clamped). Tall sheets use `scroll`
  (ScrollView bounded by maxHeight, close row fixed; the DS-5
  upgrade recipe). Backdrop is the `overlay` token; fade unless
  reduced motion is on or not yet known (shared tri-state read
  with Skeleton); required label announced on open,
  `accessibilityViewIsModal` (focus trap/return is device-pass
  verification, #213), direction from ThemeProvider (a Modal
  escapes the app RTL shell). `bottomInset` is injected as a
  number — only Screen imports safe-area-context. Flat default,
  `elevated` is `shadow.sheet` opt-in (D6). No drag-to-dismiss.
  Sheet has its own style-clamp list: placement keys
  (position/insets/zIndex/pointerEvents/flex/alignSelf) Card
  allows are clamped here. First migration: the delete-confirm
  sheet, content/padding unchanged (parity by construction).

DS-5 proof migration (#214): `app/modal/upgrade.tsx` is the first
full screen on DS primitives (Screen/IconButton/Text/Card/Button/
Row/Stack/Icon, zero inline styles, baseline entry removed).
Findings for later migrations: the hero medallion and benefit icon
tiles have no primitive yet (EmptyState is title/body; benefit rows
are DS-8's ListRow), so they stay token-styled in a co-located
StyleSheet; Screen's single padding token conflates header and
content insets (upgrade's 16 header / 24 content became xl for
both); ghost Button is the text-button, so a secondary-toned
restore link becomes accent; Button labels cannot carry
`fontVariant: tabular-nums` (Text clamps it). Button also brings
internal geometry the old pressables lacked — `paddingHorizontal`
(lg 16 at md, md 12 at sm, vs 0), a 1dp border on every variant
(transparent on ghost), and `minWidth` 44 — invisible at default
font scale with centered labels, but the padding narrows the
label content box (trial −32dp, plans −24dp, plus borders) and
moves the wrap/overflow threshold for long localized labels at
large Dynamic Type; Button's label `Text` has no `flexShrink`,
so a half-width plan label may overflow rather than wrap-and-grow
as the old column pressable did. Later migrations with long or
half-width labels need a largest-font-size device check (upgrade's
is on #214) before assuming parity. Sheet/Chip/Badge
were not applicable: a full-screen modal route is not a sheet,
and nothing on the screen is selectable or a status pill.
Equidistant off-scale values split by kind on this screen:
spacing and heights rounded down (DS line-heights and the 44pt
floor already add height), while icon sizes (benefit/close
18→md 20) and tile radius (10→md 12) rounded up, documented
in the file; device parity screenshots remain open on #214.

DS-8 rows/controls (#216), same style-clamp discipline (ListRow,
SwitchRow, SegmentedControl and the Slider/RangeSlider containers
share one pinned ROW list in layoutStyle.spec.ts; Toggle shares
IconButton's fixed-box list by reference):

- `Slider enabled onToggle label value onValueChange minimumValue
  maximumValue step minLabel maxLabel` and `RangeSlider enabled
  onToggle label minValue maxValue onMinChange onMaxChange min max
  step` — adopted as-is from `features/sets/components/` (#140/#102,
  sole caller `guruFilterCards`): same API, same dim-when-off (0.4
  opacity, gesture disabled), thumbs clamped against each other.
  The gesture core is `SliderTrack` (internal, not in the barrel;
  stories/spec still required by the DoD gate) and the compact
  filter switch is `Toggle value onToggle label` (42x24 track,
  hitSlop to a 44pt target, switch role/state derived). Boundary
  compliance cost three documented changes: theme reads go through
  the DS ThemeProvider; localized accessible names/captions are
  injected props (functions of the formatted value, live during a
  drag; English defaults are the adopted strings, guru passes its
  `t()` strings so HE/RU/AR names are byte-identical); haptics stay
  app-side (expo-haptics is outside the boundary — guru wraps
  `onToggle`). Token rounding: Toggle motion 180ms -> `motion.base`
  (200ms), RangeSlider stack gap 6 -> `spacing.sm`, Min/Max captions
  raw 11/500 -> caption step (12/500), end labels `textMuted` ->
  `secondary` and the disabled readout `textMuted` -> `secondary`
  (AA; muted is 2.92/3.50:1), and the readout/end labels gain token
  lineHeights (caption 16 / overline 14) where the adopted code set
  fontSize only and took platform-default leading. A11y completion,
  not a re-spec: the adjustable track now carries
  `accessibilityValue` plus increment/decrement actions (one step,
  or a tenth of the range when continuous, snapped through the
  gesture's own worklet) — before, a screen-reader user could hear
  the value but not change it. `now`/`text`/name all read the live
  display value, and an out-of-range `value` prop clamps at the
  source so readout, name and `now` agree inside [min, max] (the
  thumb/fill already clamped visually). Track stays forced LTR in
  both directions (adopted).
- `ListRow label description leading trailing onPress disabled
  selected` — label + description + slot composition. Static by
  default (no role: a label/value row is text); with `onPress` a
  button with >=44pt target, `surfaceSecondary` pressed/selected
  fill (label 15.2:1 light / 12.0:1 dark on it). No shell of its
  own: compose inside `Card` (`padding="none"` for row lists, the
  row carries `spacing.lg`/`sm` padding) or standalone — inside a
  padded Card the row padding double-insets, so row lists choose
  `Card padding="none"` and label/value header rows compose
  `Row` + `Text` instead (see the profile table).
- `SwitchRow label description leading value onValueChange
  disabled` — the profile notifications pattern on the platform RN
  Switch, token-styled in both schemes (track `border` off /
  `primary` on, thumb `surface`, iOS off-track `border` — profile
  left the iOS off-track to the platform gray). The row is not
  pressable — the Switch is the one control (switch role,
  checked/disabled derived), so a tap cannot double-toggle;
  disabled dims the whole row (`DISABLED_OPACITY`). Boundary
  contrast: the off track `border` on `surface` (and the `surface`
  thumb on it) is 1.34:1 light / 1.28:1 dark, under the 3:1
  non-text boundary guideline (on track 5.31/3.44:1). Those are
  profile's verbatim tokens, kept profile-verbatim rather than
  silently retokened on adoption (Button-secondary precedent);
  accepted pending Ivan's decision on #216, pinned in the spec so
  strengthening the off token is a deliberate change. Toggle
  (custom, sliders) and SwitchRow (platform, settings) coexist
  until a migration unifies them deliberately.
- `SegmentedControl value onValueChange accessibilityLabel` with
  options as children (`SegmentedControl.Item value icon disabled`)
  — the profile theme-toggle pattern generalized. Radiogroup +
  radio/checked semantics (not tab: no tab panels), selected label
  `default` on the `surface` indicator, unselected `secondary` on
  `surfaceSecondary` (AA both schemes). Token rounding vs profile
  ThemeToggle: track padding 3 -> `spacing.xs` 4, item gap 6 ->
  `spacing.xs` 4, label 13 -> bodySm 13.5, icon 14 -> `sm` 16,
  indicator radius 9 -> `radius.sm` 8 (track radius 12 = `radius.md`
  exact), items 40 -> >=44pt, icon strokeWidth 2.1 selected / 1.7
  unselected -> lucide default 2 (`Icon` has no strokeWidth prop),
  indicator motion reanimated 200ms -> RN Animated `motion.base`
  200ms. Direction follows the injected theme direction (profile
  forced LTR; the indicator anchors at logical start and translates
  toward the logical end), jumps under reduced motion or before the
  preference is known, and positions without animating on first
  layout. The radiogroup gains a required accessible name (profile's
  had none). Unknown `value` checks nothing and hides the indicator
  (loading state); duplicate Item values and non-Item children
  throw in dev. Haptics stay app-side (wrap `onValueChange`).

Profile-screen expressibility proof (#216 done-when; the screen
itself is NOT migrated here — that is the post-proof migration).
Every pattern in `features/profile/profileScreen.tsx` (37 inline
styles today; 39 when carded) plus its `themeToggle` /
`languageToggle` / `aboutSection` companions, mapped honestly —
including the residuals R1 review found undercounted. General
deltas on every row: inter-section margins round to spacing tokens
(28/24/20/18/14/10/1 -> xxl/xl/xl/lg/lg/md/none-or-xs), icon
strokeWidth 1.8 -> lucide default 2 (`Icon` has no strokeWidth
prop), and `textMuted` copy -> `secondary` (AA):

| Profile pattern | DS expression | Delta / residual at migration |
|---|---|---|
| SafeArea edges=[] + ScrollView, padding 20, bottom 40 | `Screen scroll edges={[]} padding="xl"` | single padding token: 20 -> xl 24 and bottom 40 -> 24 (DS-5 Screen finding); keyboard behavior n/a |
| Title 28/600/-0.6, marginBottom 24 | `Text variant="display"` | none (exact token); margin via Stack gap xl |
| Account/appearance shells (radius 16, surface, border, padding 16) | `Card` (default) | none |
| Avatar tile 42pt circle (surfaceSecondary + border, User 19/1.8, photo fill, loading fade, web `<img referrerPolicy>`) | app-side tile in the `Row` leading slot (Image/img stays app-side) | **Residual:** no Avatar primitive and no Card circle/`surfaceSecondary` tone — token StyleSheet tile app-side or an Avatar/Card-tone decision; icon 19 -> md 20 |
| Identity column: name 17/600 (2 lines) or email 15/600, email 12 muted (1 line), status/guest/local-only 13, loading/offline 15 muted, guest a11y label, web physical textAlign | `Stack` + `Text heading/body/bodySm/caption` (`numberOfLines`/`accessibilityLabel` pass through Text) | name/guest exact; email 12 muted -> caption secondary; status 13 -> bodySm 13.5; loading/offline muted -> secondary; marginTop 1 -> gap none/xs; align start is logical (DS computes the web side from direction) |
| Sign-in CTA (primary, radius 10, padding 11/14, label 14/600, chevron 15) | `Button variant="primary"` + directional chevron icon slot | Button geometry (DS-5): radius md 12, height 44/48, label bodySm 13.5 or body 15, icon sm 16, gap sm 8 |
| Sign-out (bordered, danger icon+label 14/500) / delete (danger, busy spinner, opacity 0.6) | `Button variant="destructive"` (sign-out) / `ghost` + `loading` (delete) | sign-out gains dangerSubtle fill + danger border (was surface + border) or ghost loses the border and the label turns accent, not danger (DS-5); delete busy = Button loading (busy state + spinner slot), disabled dim 0.5 vs 0.6; label 14/500 -> bodySm/body 600 |
| Section headers (12/600 uppercase, letterSpacing 0.6, muted, marginStart 4) | `SectionLabel` | no uppercase/letterSpacing, secondary tone (DS-3 decision); margins are parent Stack gap (SectionLabel takes no margins) |
| Theme/language label + current-value header rows (15/500 + 13 secondary, space-between) | `Row justify="space-between"` + `Text body` + `Text bodySm secondary` | value 13 -> bodySm 13.5 only. (Static `ListRow` would double-inset inside the padded Card — its lg/sm padding + 44pt floor vs the ~21pt header row — so Row is the expression here.) |
| Theme segmented (3 icon options, radiogroup, sliding indicator, haptics) | `SegmentedControl` + `Item icon` (Monitor/Sun/Moon) | rounding listed in the SegmentedControl bullet above (padding 3->4, gap 6->4, label 13->13.5, icon 14->16, indicator radius 9->8, items 40->44, stroke 2.1/1.7->2); mirrors in RTL instead of forced LTR; radiogroup gains a name; haptics wrap `onValueChange` |
| Language select (current value 14/600 + ChevronDown 16, bordered surfaceSecondary shell radius 12, paddingH 12, minHeight 44, `expanded` + `accessibilityValue.text`) | pressable `ListRow` (label = current language, `accessibilityLabel` = selector name, trailing ChevronDown) | **Residuals:** no `accessibilityState.expanded` and no `accessibilityValue.text` in ListRow's API; resting fill transparent with no border (the bordered surfaceSecondary shell is not expressible — `selected` would fake the fill with the wrong state); label body 15/500 vs 14/600; row padding lg/sm 16/8 vs paddingH 12 (double-inset inside the padded Card) |
| Language sheet (fade Modal, overlay backdrop = labelled cancel, paddingH 32; sheet radius 16 surface border padding 6; radiogroup + radio options, selected fill, label 15 700/500 text/secondary, per-option `accessibilityLanguage`, haptics) | `Sheet placement="center" backdropLabel` + caller radiogroup View + pressable `ListRow selected` per option | backdrop inset xxl 32, radius lg 16, fade and labelled backdrop exact; sheet padding 6 -> xs 4 or sm 8. **Residuals:** radio/checked becomes button/selected (no radio role for full-width rows; Chip has radio but is not a row); no per-option `accessibilityLanguage`; selected/unselected label weight+tone not expressible (ListRow label is always body/500/default); option padding lg/sm 16/8 + radius md 12 vs paddingH 12 + radius 10 |
| Notifications row (Bell 17/1.8 + label 15/500 + RN Switch border/primary/surface, shell padding 16/12, row minHeight 40, native-only) | `Card padding="none"` + `SwitchRow` + Bell leading | switch tokens profile-verbatim (off-boundary 1.34/1.28:1 accepted pending Ivan, above); iOS off-track gains the `border` token (profile: platform gray); row padding lg/sm 16/8 + floor 44 vs shell 16/12 + row 40 (inside a default padded Card it would double-inset); icon 17 -> sm 16; label exact; web hiding stays app-side |
| What's-new row (Sparkles 17 + label 15/500 + chevron 17 muted, shell radius 14 padding 14/12, distinct a11y label) | `Card padding="none"` + pressable `ListRow` (`accessibilityLabel` carries the distinct name) | shell radius 14 -> lg 16; padding 14/12 -> row lg/sm 16/8, gap 10 -> md 12; icons 17 -> sm 16, chevron muted -> secondary; label exact |
| Disclaimer shell (surfaceSecondary, border, radius 14, padding 14, gap 8) + centered 12/18 muted text with own a11y label + privacy link (role link, underline, 12/18 secondary, hitSlop 8) | `Card` + `Stack gap="sm"` + `Text caption secondary align="center"` (a11y label passes through) + ghost `Button` | **Residuals:** Card has no `surfaceSecondary` tone (surface only) and radius 14 -> lg 16, padding 14 -> lg 16; text 12/18 muted -> caption 12/16 secondary; privacy link becomes role button (no link role), accent bodySm 13.5/600 with no underline (Text clamps textDecoration) and a 44pt Button target vs hitSlop text |
| Version footer (12 muted, tabular-nums, centered, marginTop 20) | `Text caption secondary align="center"` | tabular-nums not expressible (Text clamps fontVariant, DS-5 finding); muted -> secondary; margin 20 -> xl 24 |

So the row/control patterns DS-8 was carded for — label/value rows,
switch row, segmented theme picker, pressable rows with leading/
trailing slots, selected option rows — are expressible, but the
full profile screen is **not** expressible without either API
additions or accepted deltas. The residuals, for Ivan's decision
at migration (add API vs accept the delta vs keep an app-side
shell): (1) ListRow `expanded` + `accessibilityValue.text`;
(2) language-select bordered `surfaceSecondary` resting shell;
(3) radio-role full-width option rows + per-option
`accessibilityLanguage` + selected label weight/tone; (4) link
role + underline for the privacy link; (5) Card `surfaceSecondary`
tone (disclaimer shell, avatar tile); (6) avatar tile primitive/
shell; (7) row double-inset composition constraint (rows own
lg/sm padding — `Card padding="none"` or `Row`+`Text` inside
padded cards, extra inset where profile had 12); (8) SwitchRow
off-boundary contrast (profile-verbatim, above); (9) icon
strokeWidth; plus the known DS-5 residuals (tabular-nums, ghost
accent, Button internal geometry, Screen single padding token).
Until Ivan accepts these as migration decisions (or the API grows),
this PR is **Part of #216, not Closes** — the primitives are
delivered, the done-when proof is this honest table.


Direction is injected into `ThemeProvider` (`direction` prop, wired
from language in `app/_layout.tsx`) because the app drives RTL from
language, not `I18nManager`; primitives read `theme.direction` /
`theme.isRtl` and use logical properties only. The provider default is
`ltr` (the DS is generic; the app always passes direction explicitly)
— a provider that forgets it renders LTR, so app call sites must pass
it.

Each primitive ships a co-located spec (light/dark x LTR/RTL smoke,
a11y role/label/state, target sizes, contrast incl. pressed) and
`*.stories.tsx` covering every variant/size/state plus dark/RTL/
dark-RTL. Stories are dependency-free CSF-shaped modules with exactly
one decorator each (in `design-system/stories/`, outside the shipped
primitives); a render-smoke spec renders every story export and pins the story
name set + rendered node count per story, so dropping a variant/state
from a matrix fails the spec.

## DS-9 ratchet (#217)

- Migrated screens are locked in by `scripts/ci/checkDsUsage.cjs`
  (`npm run lint:ds-usage`, in CI via its Jest spec): the list is
  exactly `app/modal/upgrade.tsx` (DS-5 proof) and
  `features/sets/components/deleteConfirmSheet.tsx` (DS-7 shell,
  DS-9 content on DS Text/Button). A migrated file must
  value-import Text from the barrel (a type-only import or a
  re-export renders nothing and does not count), must not import
  raw RN Text in any direct spelling (named, aliased,
  re-exported, default/namespace member or bracket access
  (incl. parenthesized `(RN).Text` and `RN['Text' as const]`),
  namespace/require-destructured (incl. the assignment form
  `({ Text: Raw } = require(...))`), `require(...).Text`, compact
  `import{Text}from'...'`, literal dynamic
  `import('react-native')`, or a `node_modules/` path specifier
  with dot segments resolved; indirect dataflow taint is an
  accepted residual of the regex checker), and must hold no
  `inlineStyleBaseline.json` entry, so the inline-style gate
  fails on the first new over-budget style. Screens that merely
  consume a primitive (guruFilterCards' sliders) or the
  ThemeProvider (`app/_layout.tsx`) are not migrated and stay off
  the list until their content moves. Baselines only shrank:
  inline styles 150 -> 147 (delete-confirm's 3), full-ESLint
  ratchet 101 -> 100 (setCard's unused Sparkles import).
- Expo-template leftovers (`Themed`, `StyledText`,
  `EditScreenInfo`) were already deleted in #60; DS-9 verified
  no callers remain and `scripts/ci/noDeadCode.spec.ts` keeps
  them out. `components/themedPressable.tsx` is a live app
  component, not a template leftover, and stays until its
  callers migrate to Button.
- Standalone typecheck: `design-system/tsconfig.json` +
  `npm run typecheck:ds` type-checks the shipped DS surface
  (specs/stories excluded) with no `@/` paths and no ambient
  app/Jest types — extraction insurance for #93. It runs in CI
  through `scripts/ci/dsStandaloneTsc.spec.ts` under Jest
  (ci.yml has no step for it and the PAT cannot edit workflows),
  with a positive-control fixture that must fail.

## Storybook (DS-4, #212)

Run it on device with `npm run storybook` (sets
`STORYBOOK_ENABLED=true`, then `expo start`; open the dev build /
Expo Go as usual; the script uses unix shell syntax like
`check:edge`). Metro swaps the app entry for
`.rnstorybook/index.tsx` only under that flag and only when
`NODE_ENV` is not production — production Metro never loads the
Storybook package (lazy require in `metro.config.js`), so the
production bundle contains no Storybook code. Telemetry and the
:7007 channel server are disabled by default. Config lives in
`.rnstorybook/` (`main.ts` story glob, `preview.tsx` global
decorator, generated `storybook.requires.ts` — committed so a fresh
clone typechecks, regenerated on every Storybook start; do not edit
it by hand). Versions are pinned exact in devDependencies
(`@storybook/react-native` + `storybook` 11.0.1,
`@gorhom/bottom-sheet` 5.2.14 — the Storybook UI imports it directly
despite the optional peer; Controls/Actions are built into v11).
Decision record: `docs/decisions/2027-01-01-storybook.md`.

The global decorator (`.rnstorybook/StoryEnvDecorator.tsx`) adds
scheme (Story/Light/Dark), direction (Story/LTR/RTL) and font-scale
(85–200%) toggles above every story. "Story" keeps the story's baked
matrix cell; the others override it via `StoryEnv`
(`design-system/stories/storyDecorator.tsx` — the one sanctioned
deep import, scoped by the boundary checker). The entry
(`.rnstorybook/index.tsx`) supplies the single
`GestureHandlerRootView` + `SafeAreaProvider` pair for UI and
stories; the decorator does not repeat them. Font scale simulates
OS text scaling through `ThemeProvider`'s `fontScale` typography
multiplier, since RN cannot override the OS scale; OS scaling still
applies on top, so catalog percentages are relative.

Stories are part of each primitive's definition of done, enforced by
`scripts/ci/checkDsStories.cjs` (`npm run check:ds-stories`, and in
CI via its Jest spec): discovery under `primitives/` is closed
(flat, PascalCase; anything else fails instead of hiding), every
primitive needs a sibling `*.stories.tsx` whose exports are real
`story(...)` calls with literal dark/RTL arguments matching their
names, a `Primitives/<Name>` CSF title whose component is the
named sibling import, and JSX/`createElement` rendering the
primitive itself; registration is verified against the
render-smoke spec's imports, `MODULES` and `EXPECTED` pins in
both directions (pins of 1 — decorator canvas alone — fail).
Structural matching runs on a view with comments and
string/template literal contents blanked, so fakes written
inside literals register nothing.

## Visual regression (#282)

`e2e/visual.spec.ts` is the repeatable net after the one-time
device passes: the five tabs, the migrated upgrade and
delete-confirm screens, and a primitive gallery
(`components/dsGallery.tsx`, route `/ds-gallery?section=...`)
covering representative variants/states of each primitive
in-viewport (representative, not exhaustive), each in
light/dark x EN/HE (RTL). The gallery renders only in dev or on
a localhost web origin — the Playwright export — and redirects
home in hosted/native production. Stability measures (not a
determinism guarantee): fixture-mocked Supabase, fixed clock,
reduced motion, fonts awaited, settle wait. Baselines
in `e2e/screenshots/` match only inside the Playwright Docker
image CI uses; regenerate with `npm run test:visual:update`
(never outside Docker) and review the PNG diff like code. A
deliberate token change must fail a screenshot — if it does not,
the matrix has a hole. Decision record:
`docs/decisions/2027-01-01-ds-visual-regression.md`.
