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
  DS-3), and itself via relative paths. Lucide and safe-area are peer
  deps at extraction (#93).
  Never `features/`, `app/`, `lib/`, stores, i18n, or navigation.
- Enforcement: ESLint `no-restricted-imports` in `eslint.rtl.config.js`
  (the `npm run lint` gate) plus `scripts/ci/checkDsBoundary.cjs`, whose
  spec ships positive-control fixtures proving the guard can fail.
  The checker also bans computed `require()`/`import()` specifiers
  in non-spec code (variable/concatenation/template substitution),
  which would otherwise evade the deep-import ban by indirection.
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

## Primitives (DS-2 #210, DS-3 #211, DS-6 #215, DS-7 #213)

`Text`, `Button`, `IconButton`, plus the `Icon` wrapper for the curated
lucide set (D3). Composition-first: children/icon slots, variant props,
no `iconName` strings. Note D3 curation is enforced inside the DS by
boundary lint; app code can still import lucide directly until the
DS-9 ratchet bans it outside the barrel — migrate through `icons.*`.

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
