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

/** Layout escape hatch for Text: margins, flex, box dims. */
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
