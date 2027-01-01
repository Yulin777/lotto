import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Style keys the primitives own, as one list per primitive (#229
 * round 3). Each list drives BOTH the `Omit` in the public `style`
 * prop type and the runtime clamp applied after caller style, so the
 * two cannot drift: a key omitted from the type is always also
 * clamped against a cast, and vice versa. Round 2 maintained the two
 * by hand and sibling keys leaked (`borderTopWidth` beside the
 * omitted `borderWidth`, Text `transform` beside `opacity`).
 *
 * What is owned: every key that can restyle the variant/type visuals
 * or shrink the >=44pt target — per-side/per-corner border width,
 * color and radius, background fill/image, shadow/elevation, filter,
 * outline, opacity, transform, direction, and (Text) the font/text
 * keys. What stays caller-owned is external layout: flex sizing,
 * margins, position/insets, zIndex, width/height where they can only
 * enlarge (Button), and `display` — conditional hiding is legitimate.
 */

// Every border key RN exposes: shorthand, per-side (physical +
// logical + block), per-corner radius, style and curve. Omitting only
// `borderWidth`/`borderColor` left the per-side siblings typechecking.
const BORDER_KEYS = [
  'borderWidth', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth',
  'borderLeftWidth', 'borderStartWidth', 'borderEndWidth',
  'borderColor', 'borderTopColor', 'borderRightColor', 'borderBottomColor',
  'borderLeftColor', 'borderStartColor', 'borderEndColor',
  'borderBlockColor', 'borderBlockStartColor', 'borderBlockEndColor',
  'borderRadius', 'borderTopLeftRadius', 'borderTopRightRadius',
  'borderBottomLeftRadius', 'borderBottomRightRadius',
  'borderTopStartRadius', 'borderTopEndRadius',
  'borderBottomStartRadius', 'borderBottomEndRadius',
  'borderStartStartRadius', 'borderStartEndRadius',
  'borderEndStartRadius', 'borderEndEndRadius',
  'borderStyle', 'borderCurve',
] as const;

// Fill + image: a background image/gradient paints over the variant
// fill just as surely as a backgroundColor swap.
const BACKGROUND_KEYS = [
  'backgroundColor', 'backgroundImage', 'backgroundPosition',
  'backgroundRepeat', 'backgroundSize', 'experimental_backgroundImage',
  'experimental_backgroundPosition', 'experimental_backgroundRepeat',
  'experimental_backgroundSize',
] as const;

// Compositing/effects: each can hide, fade, blur, shadow or outline
// the primitive against its variant (flat by default, D6; pressed
// feedback is the DS scale, applied after the clamp). `overflow`
// clips the label/glyph; `outline*` can erase the web focus ring.
const EFFECT_KEYS = [
  'opacity', 'transform', 'transformOrigin', 'filter', 'mixBlendMode',
  'isolation', 'backfaceVisibility', 'shadowColor', 'shadowOffset',
  'shadowOpacity', 'shadowRadius', 'elevation', 'boxShadow',
  'outlineColor', 'outlineOffset', 'outlineStyle', 'outlineWidth',
  'overflow', 'boxSizing', 'direction',
] as const;

// Internal arrangement of icon + label is composition, not external
// layout: flexDirection/gap/justifyContent restyle the variant's
// content layout. Horizontal padding is size-owned, and the per-side
// siblings outrank the `paddingHorizontal` constraint in RN.
const BUTTON_INTERNAL_KEYS = [
  'flexDirection', 'alignItems', 'justifyContent', 'alignContent',
  'flexWrap', 'gap', 'rowGap', 'columnGap',
  'paddingLeft', 'paddingRight', 'paddingStart', 'paddingEnd',
  'paddingInline', 'paddingInlineStart', 'paddingInlineEnd',
] as const;

export const BUTTON_OMITTED_STYLE_KEYS = [
  'minHeight', 'minWidth', 'maxHeight', 'maxWidth',
  ...BORDER_KEYS, ...BACKGROUND_KEYS, ...EFFECT_KEYS, ...BUTTON_INTERNAL_KEYS,
] as const satisfies readonly (keyof ViewStyle)[];

// IconButton's box is fixed, so width/height/aspectRatio and every
// padding key (padding shrinks the glyph's content box) are owned too.
export const ICON_BUTTON_OMITTED_STYLE_KEYS = [
  ...BUTTON_OMITTED_STYLE_KEYS,
  'width', 'height', 'aspectRatio',
  'padding', 'paddingHorizontal', 'paddingVertical', 'paddingTop',
  'paddingBottom', 'paddingBlock', 'paddingBlockStart', 'paddingBlockEnd',
] as const satisfies readonly (keyof ViewStyle)[];

// Type-owned keys: the variant step + tone + align decide all of
// these. `fontStyle`/`fontVariant`/`textDecoration*`/`textShadow*`
// are type visuals with no variant prop, so they are not caller
// escape hatches either; a future link/emphasis variant adds a prop.
const TEXT_TYPE_KEYS = [
  'color', 'fontFamily', 'fontSize', 'fontStyle', 'fontVariant',
  'fontVariationSettings', 'fontWeight', 'includeFontPadding',
  'letterSpacing', 'lineHeight', 'textAlign', 'textAlignVertical',
  'textDecorationColor', 'textDecorationLine', 'textDecorationStyle',
  'textShadowColor', 'textShadowOffset', 'textShadowRadius',
  'textTransform', 'verticalAlign', 'writingDirection',
] as const;

// Every padding key RN exposes (shorthand, physical, logical, block,
// inline). Card/Screen own padding via spacing-token props; Row/Stack/
// SectionLabel/Divider have no padding at all (parent gap/padding).
const PADDING_KEYS = [
  'padding', 'paddingHorizontal', 'paddingVertical', 'paddingTop',
  'paddingBottom', 'paddingLeft', 'paddingRight', 'paddingStart',
  'paddingEnd', 'paddingBlock', 'paddingBlockStart', 'paddingBlockEnd',
  'paddingInline', 'paddingInlineStart', 'paddingInlineEnd',
] as const;

// Every margin key: Row/Stack/SectionLabel/Divider/Screen take no
// margins — spacing belongs to the parent's gap/padding (DS-3
// preflight), so a cast style cannot smuggle one in either.
const MARGIN_KEYS = [
  'margin', 'marginHorizontal', 'marginVertical', 'marginTop',
  'marginBottom', 'marginLeft', 'marginRight', 'marginStart',
  'marginEnd', 'marginBlock', 'marginBlockStart', 'marginBlockEnd',
  'marginInline', 'marginInlineStart', 'marginInlineEnd',
] as const;

// Internal arrangement keys owned by layout primitives (DS-3): the
// flex axis/gap/alignment are variant/prop decisions, not style.
const ARRANGEMENT_KEYS = [
  'flexDirection', 'alignItems', 'justifyContent', 'alignContent',
  'flexWrap', 'gap', 'rowGap', 'columnGap',
] as const;

export const CARD_OMITTED_STYLE_KEYS = [
  ...BORDER_KEYS, ...BACKGROUND_KEYS, ...EFFECT_KEYS,
  ...PADDING_KEYS, ...ARRANGEMENT_KEYS,
] as const satisfies readonly (keyof ViewStyle)[];

export const STACK_OMITTED_STYLE_KEYS = [
  ...BORDER_KEYS, ...BACKGROUND_KEYS, ...EFFECT_KEYS,
  ...PADDING_KEYS, ...MARGIN_KEYS, ...ARRANGEMENT_KEYS,
] as const satisfies readonly (keyof ViewStyle)[];

// Screen is the root surface: flex sizing and box dims are owned too
// (it always fills its parent), margins/padding/arrangement as above.
export const SCREEN_OMITTED_STYLE_KEYS = [
  ...STACK_OMITTED_STYLE_KEYS,
  'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight',
  'aspectRatio', 'flex', 'flexGrow', 'flexShrink', 'flexBasis',
  // alignSelf shrink-wraps the root surface against flex:1 (#235 R1).
  'alignSelf',
] as const satisfies readonly (keyof ViewStyle)[];

// SectionLabel is a fixed row (label + optional trailing action).
export const SECTION_LABEL_OMITTED_STYLE_KEYS = [
  ...STACK_OMITTED_STYLE_KEYS,
] as const satisfies readonly (keyof ViewStyle)[];

// Divider dims are orientation-owned (hairline x full / full x
// hairline); inset is a spacing-token prop, not a margin.
export const DIVIDER_OMITTED_STYLE_KEYS = [
  ...STACK_OMITTED_STYLE_KEYS,
  'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight',
  'aspectRatio',
  // Flex family: flex:1 on a horizontal divider grows it to fill the
  // parent's height — the width/height siblings by another name (#235 R1).
  'flex', 'flexGrow', 'flexShrink', 'flexBasis',
] as const satisfies readonly (keyof ViewStyle)[];

// Chip is a selectable Button-shaped target (DS-6): same >=44pt floor,
// variant visuals and icon+label arrangement, so it shares Button's
// list by reference — one pin covers both, they cannot drift.
export const CHIP_OMITTED_STYLE_KEYS = BUTTON_OMITTED_STYLE_KEYS;

// Badge/Skeleton are shrink-wrap visuals (DS-6): box dims and flex
// growth would distort the pill/placeholder (dims are Skeleton props,
// Badge is content-sized), so both share Stack's list plus dims and
// the flex-growth family. flexShrink stays caller-owned (truncation
// in a crowded row is legitimate layout).
export const SKELETON_OMITTED_STYLE_KEYS = [
  ...STACK_OMITTED_STYLE_KEYS,
  'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight',
  'aspectRatio', 'flex', 'flexGrow', 'flexBasis',
] as const satisfies readonly (keyof ViewStyle)[];
// Badge additionally owns alignSelf (shrink-wrap flex-start): a
// caller alignSelf would silently lose to the themed style, so it
// is omitted from the type instead of pretending to be layout.
export const BADGE_OMITTED_STYLE_KEYS = [
  ...SKELETON_OMITTED_STYLE_KEYS,
  'alignSelf',
] as const satisfies readonly (keyof ViewStyle)[];

// EmptyState is a centered Stack composition (DS-6): parent owns
// spacing, internal arrangement/padding are primitive-owned.
export const EMPTY_STATE_OMITTED_STYLE_KEYS = STACK_OMITTED_STYLE_KEYS;

// Sheet is a Card-shaped surface in a Modal (DS-7), but placement
// is the variant: Card's list plus the keys that would detach the
// sheet from its bottom/center anchor or break the modal contract —
// position/insets, zIndex (layers token, no magic stacking),
// pointerEvents (taps falling through to the backdrop dismiss),
// flex family and alignSelf (bottom sheet must stay full-bleed).
// Margins and box dims stay caller layout for centered migrations
// (maxWidth 310, width 300, minWidth 200); maxHeight is a prop, so
// it is omitted here rather than silently overridden by the cap.
export const SHEET_OMITTED_STYLE_KEYS = [
  ...CARD_OMITTED_STYLE_KEYS,
  'maxHeight', 'pointerEvents', 'position',
  'top', 'bottom', 'left', 'right', 'start', 'end',
  'inset', 'insetBlock', 'insetBlockStart', 'insetBlockEnd',
  'insetInline', 'insetInlineStart', 'insetInlineEnd',
  'zIndex', 'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf',
] as const satisfies readonly (keyof ViewStyle)[];


// DS-8 rows/controls (#216): ListRow, SwitchRow, SegmentedControl and
// the adopted Slider/RangeSlider containers share one list. Height is
// owned (the >=44pt row/item floor and the slider track stack must not
// shrink or clip at large Dynamic Type — maxHeight clips the same
// way), internal arrangement and padding are primitive-owned, and
// margins/width/flex stay caller layout as on Button/Chip. minWidth/
// maxWidth stay caller-owned: a row may legitimately cap its width in
// a wide shell, unlike a Button whose label must not be squeezed.
export const ROW_OMITTED_STYLE_KEYS = [
  'height', 'minHeight', 'maxHeight',
  ...BORDER_KEYS, ...BACKGROUND_KEYS, ...EFFECT_KEYS,
  ...ARRANGEMENT_KEYS, ...PADDING_KEYS,
] as const satisfies readonly (keyof ViewStyle)[];

// Toggle is the compact filter switch adopted with the sliders
// (DS-8): a fixed box like IconButton, so it shares IconButton's
// pinned list by reference — one pin covers both.
export const TOGGLE_OMITTED_STYLE_KEYS = ICON_BUTTON_OMITTED_STYLE_KEYS;

export const TEXT_OMITTED_STYLE_KEYS = [
  ...BORDER_KEYS, ...BACKGROUND_KEYS, ...EFFECT_KEYS, ...TEXT_TYPE_KEYS,
] as const satisfies readonly (keyof TextStyle)[];

/** Layout escape hatch for Button: flex, margins, enlarging dims. */
export type ButtonLayoutStyle = Omit<
  ViewStyle,
  (typeof BUTTON_OMITTED_STYLE_KEYS)[number]
>;

/** Layout escape hatch for IconButton: margins, alignSelf, flex. */
export type IconButtonLayoutStyle = Omit<
  ViewStyle,
  (typeof ICON_BUTTON_OMITTED_STYLE_KEYS)[number]
>;

/** Layout escape hatch for Card: margins, flex, box dims. */
export type CardLayoutStyle = Omit<ViewStyle, (typeof CARD_OMITTED_STYLE_KEYS)[number]>;
/** Layout escape hatch for Row/Stack: flex sizing, box dims, position. */
export type StackLayoutStyle = Omit<ViewStyle, (typeof STACK_OMITTED_STYLE_KEYS)[number]>;
/** Layout escape hatch for Screen: display, position/insets,
 * pointerEvents, cursor, zIndex — no sizing, margins or visuals. */
export type ScreenLayoutStyle = Omit<ViewStyle, (typeof SCREEN_OMITTED_STYLE_KEYS)[number]>;
export type SectionLabelLayoutStyle = Omit<ViewStyle, (typeof SECTION_LABEL_OMITTED_STYLE_KEYS)[number]>;
export type DividerLayoutStyle = Omit<ViewStyle, (typeof DIVIDER_OMITTED_STYLE_KEYS)[number]>;
/** Layout escape hatch for Chip: identical to Button's. */
export type ChipLayoutStyle = ButtonLayoutStyle;
/** Layout escape hatch for Badge: flexShrink, position. */
export type BadgeLayoutStyle = Omit<ViewStyle, (typeof BADGE_OMITTED_STYLE_KEYS)[number]>;
/** Layout escape hatch for Skeleton: alignSelf, flexShrink, position. */
export type SkeletonLayoutStyle = Omit<ViewStyle, (typeof SKELETON_OMITTED_STYLE_KEYS)[number]>;
/** Layout escape hatch for EmptyState: identical to Stack's. */
export type EmptyStateLayoutStyle = StackLayoutStyle;
/** Layout escape hatch for Sheet: margins, box dims (not maxHeight
 * — that is a prop), display, cursor. No placement keys. */
export type SheetLayoutStyle = Omit<ViewStyle, (typeof SHEET_OMITTED_STYLE_KEYS)[number]>;

/** Layout escape hatch for Text: margins, flex, box dims. */
/** Layout escape hatch for DS-8 rows/controls: margins, width, flex. */
export type RowLayoutStyle = Omit<ViewStyle, (typeof ROW_OMITTED_STYLE_KEYS)[number]>;
/** Layout escape hatch for Toggle: identical to IconButton's. */
export type ToggleLayoutStyle = IconButtonLayoutStyle;

export type TextLayoutStyle = Omit<
  TextStyle,
  (typeof TEXT_OMITTED_STYLE_KEYS)[number]
>;

function clampOf<K extends string>(keys: readonly K[]): Record<K, undefined> {
  return Object.fromEntries(keys.map((key) => [key, undefined])) as Record<
    K,
    undefined
  >;
}

/**
 * Runtime clamps, spread FIRST in each primitive's constraint style:
 * every omitted key is reset to `undefined` after caller style, then
 * the variant/size values re-assert the keys the primitive sets.
 */
export const BUTTON_STYLE_CLAMP = clampOf(BUTTON_OMITTED_STYLE_KEYS);
export const ICON_BUTTON_STYLE_CLAMP = clampOf(ICON_BUTTON_OMITTED_STYLE_KEYS);
export const TEXT_STYLE_CLAMP = clampOf(TEXT_OMITTED_STYLE_KEYS);
export const CARD_STYLE_CLAMP = clampOf(CARD_OMITTED_STYLE_KEYS);
export const STACK_STYLE_CLAMP = clampOf(STACK_OMITTED_STYLE_KEYS);
export const SCREEN_STYLE_CLAMP = clampOf(SCREEN_OMITTED_STYLE_KEYS);
export const SECTION_LABEL_STYLE_CLAMP = clampOf(SECTION_LABEL_OMITTED_STYLE_KEYS);
export const DIVIDER_STYLE_CLAMP = clampOf(DIVIDER_OMITTED_STYLE_KEYS);
export const CHIP_STYLE_CLAMP = BUTTON_STYLE_CLAMP;
export const BADGE_STYLE_CLAMP = clampOf(BADGE_OMITTED_STYLE_KEYS);
export const SKELETON_STYLE_CLAMP = clampOf(SKELETON_OMITTED_STYLE_KEYS);
export const EMPTY_STATE_STYLE_CLAMP = STACK_STYLE_CLAMP;
export const SHEET_STYLE_CLAMP = clampOf(SHEET_OMITTED_STYLE_KEYS);
export const ROW_STYLE_CLAMP = clampOf(ROW_OMITTED_STYLE_KEYS);
export const TOGGLE_STYLE_CLAMP = ICON_BUTTON_STYLE_CLAMP;
