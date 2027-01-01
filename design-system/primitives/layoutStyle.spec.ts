import {
  BUTTON_OMITTED_STYLE_KEYS,
  BUTTON_STYLE_CLAMP,
  ICON_BUTTON_OMITTED_STYLE_KEYS,
  ICON_BUTTON_STYLE_CLAMP,
  TEXT_OMITTED_STYLE_KEYS,
  TEXT_STYLE_CLAMP,
  type ButtonLayoutStyle,
  type IconButtonLayoutStyle,
  type TextLayoutStyle,
} from './layoutStyle';

/**
 * Completeness pins for the omitted-style-key lists (#229 round 4).
 *
 * The primitives' cast-sentinel specs derive their sentinel from the
 * list under test, so they prove the clamp covers the list — not that
 * the list covers RN's style surface. Deleting e.g. 'filter' from
 * EFFECT_KEYS reopened a leak while those specs and tsc stayed green.
 *
 * The expected arrays below are deliberate independent literals: do
 * NOT derive them from layoutStyle.ts. Removing or adding an omitted
 * key must show up here as a visible, reviewed diff. The type-level
 * pins go one step further and fix each layout style's allowed key
 * set, so an RN upgrade that adds a ViewStyle/TextStyle key (which
 * would silently become caller-writable) fails tsc until the new key
 * is classified as omitted or allowed here.
 */

const EXPECTED_BUTTON_OMITTED_KEYS = [
  'minHeight', 'minWidth', 'maxHeight',
  'maxWidth', 'borderWidth', 'borderTopWidth',
  'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
  'borderStartWidth', 'borderEndWidth', 'borderColor',
  'borderTopColor', 'borderRightColor', 'borderBottomColor',
  'borderLeftColor', 'borderStartColor', 'borderEndColor',
  'borderBlockColor', 'borderBlockStartColor', 'borderBlockEndColor',
  'borderRadius', 'borderTopLeftRadius', 'borderTopRightRadius',
  'borderBottomLeftRadius', 'borderBottomRightRadius', 'borderTopStartRadius',
  'borderTopEndRadius', 'borderBottomStartRadius', 'borderBottomEndRadius',
  'borderStartStartRadius', 'borderStartEndRadius', 'borderEndStartRadius',
  'borderEndEndRadius', 'borderStyle', 'borderCurve',
  'backgroundColor', 'backgroundImage', 'backgroundPosition',
  'backgroundRepeat', 'backgroundSize', 'experimental_backgroundImage',
  'experimental_backgroundPosition', 'experimental_backgroundRepeat', 'experimental_backgroundSize',
  'opacity', 'transform', 'transformOrigin',
  'filter', 'mixBlendMode', 'isolation',
  'backfaceVisibility', 'shadowColor', 'shadowOffset',
  'shadowOpacity', 'shadowRadius', 'elevation',
  'boxShadow', 'outlineColor', 'outlineOffset',
  'outlineStyle', 'outlineWidth', 'overflow',
  'boxSizing', 'direction', 'flexDirection',
  'alignItems', 'justifyContent', 'alignContent',
  'flexWrap', 'gap', 'rowGap',
  'columnGap', 'paddingLeft', 'paddingRight',
  'paddingStart', 'paddingEnd', 'paddingInline',
  'paddingInlineStart', 'paddingInlineEnd',
] as const;

const EXPECTED_ICON_BUTTON_OMITTED_KEYS = [
  'minHeight', 'minWidth', 'maxHeight',
  'maxWidth', 'borderWidth', 'borderTopWidth',
  'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
  'borderStartWidth', 'borderEndWidth', 'borderColor',
  'borderTopColor', 'borderRightColor', 'borderBottomColor',
  'borderLeftColor', 'borderStartColor', 'borderEndColor',
  'borderBlockColor', 'borderBlockStartColor', 'borderBlockEndColor',
  'borderRadius', 'borderTopLeftRadius', 'borderTopRightRadius',
  'borderBottomLeftRadius', 'borderBottomRightRadius', 'borderTopStartRadius',
  'borderTopEndRadius', 'borderBottomStartRadius', 'borderBottomEndRadius',
  'borderStartStartRadius', 'borderStartEndRadius', 'borderEndStartRadius',
  'borderEndEndRadius', 'borderStyle', 'borderCurve',
  'backgroundColor', 'backgroundImage', 'backgroundPosition',
  'backgroundRepeat', 'backgroundSize', 'experimental_backgroundImage',
  'experimental_backgroundPosition', 'experimental_backgroundRepeat', 'experimental_backgroundSize',
  'opacity', 'transform', 'transformOrigin',
  'filter', 'mixBlendMode', 'isolation',
  'backfaceVisibility', 'shadowColor', 'shadowOffset',
  'shadowOpacity', 'shadowRadius', 'elevation',
  'boxShadow', 'outlineColor', 'outlineOffset',
  'outlineStyle', 'outlineWidth', 'overflow',
  'boxSizing', 'direction', 'flexDirection',
  'alignItems', 'justifyContent', 'alignContent',
  'flexWrap', 'gap', 'rowGap',
  'columnGap', 'paddingLeft', 'paddingRight',
  'paddingStart', 'paddingEnd', 'paddingInline',
  'paddingInlineStart', 'paddingInlineEnd', 'width',
  'height', 'aspectRatio', 'padding',
  'paddingHorizontal', 'paddingVertical', 'paddingTop',
  'paddingBottom', 'paddingBlock', 'paddingBlockStart',
  'paddingBlockEnd',
] as const;

const EXPECTED_TEXT_OMITTED_KEYS = [
  'borderWidth', 'borderTopWidth', 'borderRightWidth',
  'borderBottomWidth', 'borderLeftWidth', 'borderStartWidth',
  'borderEndWidth', 'borderColor', 'borderTopColor',
  'borderRightColor', 'borderBottomColor', 'borderLeftColor',
  'borderStartColor', 'borderEndColor', 'borderBlockColor',
  'borderBlockStartColor', 'borderBlockEndColor', 'borderRadius',
  'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius',
  'borderBottomRightRadius', 'borderTopStartRadius', 'borderTopEndRadius',
  'borderBottomStartRadius', 'borderBottomEndRadius', 'borderStartStartRadius',
  'borderStartEndRadius', 'borderEndStartRadius', 'borderEndEndRadius',
  'borderStyle', 'borderCurve', 'backgroundColor',
  'backgroundImage', 'backgroundPosition', 'backgroundRepeat',
  'backgroundSize', 'experimental_backgroundImage', 'experimental_backgroundPosition',
  'experimental_backgroundRepeat', 'experimental_backgroundSize', 'opacity',
  'transform', 'transformOrigin', 'filter',
  'mixBlendMode', 'isolation', 'backfaceVisibility',
  'shadowColor', 'shadowOffset', 'shadowOpacity',
  'shadowRadius', 'elevation', 'boxShadow',
  'outlineColor', 'outlineOffset', 'outlineStyle',
  'outlineWidth', 'overflow', 'boxSizing',
  'direction', 'color', 'fontFamily',
  'fontSize', 'fontStyle', 'fontVariant',
  'fontVariationSettings', 'fontWeight', 'includeFontPadding',
  'letterSpacing', 'lineHeight', 'textAlign',
  'textAlignVertical', 'textDecorationColor', 'textDecorationLine',
  'textDecorationStyle', 'textShadowColor', 'textShadowOffset',
  'textShadowRadius', 'textTransform', 'verticalAlign',
  'writingDirection',
] as const;

type ButtonAllowedKey =
  | 'pointerEvents' | 'cursor' | 'display'
  | 'width' | 'height' | 'bottom'
  | 'end' | 'left' | 'right'
  | 'start' | 'top' | 'inset'
  | 'insetBlock' | 'insetBlockEnd' | 'insetBlockStart'
  | 'insetInline' | 'insetInlineEnd' | 'insetInlineStart'
  | 'margin' | 'marginBlock' | 'marginBlockEnd'
  | 'marginBlockStart' | 'marginBottom' | 'marginEnd'
  | 'marginHorizontal' | 'marginInline' | 'marginInlineEnd'
  | 'marginInlineStart' | 'marginLeft' | 'marginRight'
  | 'marginStart' | 'marginTop' | 'marginVertical'
  | 'padding' | 'paddingBlock' | 'paddingBlockEnd'
  | 'paddingBlockStart' | 'paddingBottom' | 'paddingHorizontal'
  | 'paddingTop' | 'paddingVertical' | 'position'
  | 'alignSelf' | 'flex' | 'flexGrow'
  | 'flexShrink' | 'flexBasis' | 'aspectRatio'
  | 'zIndex';

type IconButtonAllowedKey =
  | 'pointerEvents' | 'cursor' | 'display'
  | 'bottom' | 'end' | 'left'
  | 'right' | 'start' | 'top'
  | 'inset' | 'insetBlock' | 'insetBlockEnd'
  | 'insetBlockStart' | 'insetInline' | 'insetInlineEnd'
  | 'insetInlineStart' | 'margin' | 'marginBlock'
  | 'marginBlockEnd' | 'marginBlockStart' | 'marginBottom'
  | 'marginEnd' | 'marginHorizontal' | 'marginInline'
  | 'marginInlineEnd' | 'marginInlineStart' | 'marginLeft'
  | 'marginRight' | 'marginStart' | 'marginTop'
  | 'marginVertical' | 'position' | 'alignSelf'
  | 'flex' | 'flexGrow' | 'flexShrink'
  | 'flexBasis' | 'zIndex';

type TextAllowedKey =
  | 'pointerEvents' | 'cursor' | 'display'
  | 'width' | 'height' | 'bottom'
  | 'end' | 'left' | 'right'
  | 'start' | 'top' | 'inset'
  | 'insetBlock' | 'insetBlockEnd' | 'insetBlockStart'
  | 'insetInline' | 'insetInlineEnd' | 'insetInlineStart'
  | 'minWidth' | 'maxWidth' | 'minHeight'
  | 'maxHeight' | 'margin' | 'marginBlock'
  | 'marginBlockEnd' | 'marginBlockStart' | 'marginBottom'
  | 'marginEnd' | 'marginHorizontal' | 'marginInline'
  | 'marginInlineEnd' | 'marginInlineStart' | 'marginLeft'
  | 'marginRight' | 'marginStart' | 'marginTop'
  | 'marginVertical' | 'padding' | 'paddingBlock'
  | 'paddingBlockEnd' | 'paddingBlockStart' | 'paddingBottom'
  | 'paddingEnd' | 'paddingHorizontal' | 'paddingInline'
  | 'paddingInlineEnd' | 'paddingInlineStart' | 'paddingLeft'
  | 'paddingRight' | 'paddingStart' | 'paddingTop'
  | 'paddingVertical' | 'position' | 'flexDirection'
  | 'flexWrap' | 'justifyContent' | 'alignItems'
  | 'alignSelf' | 'alignContent' | 'flex'
  | 'flexGrow' | 'flexShrink' | 'flexBasis'
  | 'aspectRatio' | 'zIndex' | 'rowGap'
  | 'columnGap' | 'gap' | 'userSelect';

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Expect<T extends true> = T;

// Compile-time pins (checked by `npm run typecheck`, not Jest): each
// allowed set is exactly the literal union above — no more, no less.
export const LAYOUT_KEY_TYPE_PINS: [
  Expect<Equal<keyof ButtonLayoutStyle, ButtonAllowedKey>>,
  Expect<Equal<keyof IconButtonLayoutStyle, IconButtonAllowedKey>>,
  Expect<Equal<keyof TextLayoutStyle, TextAllowedKey>>,
] = [true, true, true];

describe('layoutStyle omitted-key completeness', () => {
  it.each([
    ['Button', BUTTON_OMITTED_STYLE_KEYS, EXPECTED_BUTTON_OMITTED_KEYS],
    [
      'IconButton',
      ICON_BUTTON_OMITTED_STYLE_KEYS,
      EXPECTED_ICON_BUTTON_OMITTED_KEYS,
    ],
    ['Text', TEXT_OMITTED_STYLE_KEYS, EXPECTED_TEXT_OMITTED_KEYS],
  ] as const)('%s omitted keys match the pinned list exactly', (_name, actual, expected) => {
    expect([...actual]).toEqual([...expected]);
    expect(new Set(actual).size).toBe(actual.length);
  });

  it.each([
    ['Button', BUTTON_STYLE_CLAMP, EXPECTED_BUTTON_OMITTED_KEYS],
    ['IconButton', ICON_BUTTON_STYLE_CLAMP, EXPECTED_ICON_BUTTON_OMITTED_KEYS],
    ['Text', TEXT_STYLE_CLAMP, EXPECTED_TEXT_OMITTED_KEYS],
  ] as const)('%s runtime clamp resets every pinned key', (_name, clamp, expected) => {
    expect(Object.keys(clamp).sort()).toEqual([...expected].sort());
    expect(Object.values(clamp)).toEqual(expected.map(() => undefined));
  });
});
