import {
  BUTTON_OMITTED_STYLE_KEYS,
  CARD_OMITTED_STYLE_KEYS,
  CARD_STYLE_CLAMP,
  DIVIDER_OMITTED_STYLE_KEYS,
  DIVIDER_STYLE_CLAMP,
  SCREEN_OMITTED_STYLE_KEYS,
  SCREEN_STYLE_CLAMP,
  SECTION_LABEL_OMITTED_STYLE_KEYS,
  SECTION_LABEL_STYLE_CLAMP,
  STACK_OMITTED_STYLE_KEYS,
  STACK_STYLE_CLAMP,
  BUTTON_STYLE_CLAMP,
  ICON_BUTTON_OMITTED_STYLE_KEYS,
  ICON_BUTTON_STYLE_CLAMP,
  TEXT_OMITTED_STYLE_KEYS,
  TEXT_STYLE_CLAMP,
  type ButtonLayoutStyle,
  type CardLayoutStyle,
  type DividerLayoutStyle,
  BADGE_OMITTED_STYLE_KEYS,
  BADGE_STYLE_CLAMP,
  CHIP_OMITTED_STYLE_KEYS,
  EMPTY_STATE_OMITTED_STYLE_KEYS,
  SHEET_OMITTED_STYLE_KEYS,
  SHEET_STYLE_CLAMP,
  SKELETON_OMITTED_STYLE_KEYS,
  SKELETON_STYLE_CLAMP,
  ROW_OMITTED_STYLE_KEYS,
  ROW_STYLE_CLAMP,
  TOGGLE_OMITTED_STYLE_KEYS,
  type RowLayoutStyle,
  type SkeletonLayoutStyle,
  type SheetLayoutStyle,
  type BadgeLayoutStyle,
  type ScreenLayoutStyle,
  type SectionLabelLayoutStyle,
  type StackLayoutStyle,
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

const EXPECTED_CARD_OMITTED_KEYS = [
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
  'direction', 'padding', 'paddingHorizontal',
  'paddingVertical', 'paddingTop', 'paddingBottom',
  'paddingLeft', 'paddingRight', 'paddingStart',
  'paddingEnd', 'paddingBlock', 'paddingBlockStart',
  'paddingBlockEnd', 'paddingInline', 'paddingInlineStart',
  'paddingInlineEnd', 'flexDirection', 'alignItems',
  'justifyContent', 'alignContent', 'flexWrap',
  'gap', 'rowGap', 'columnGap',
] as const;

const EXPECTED_STACK_OMITTED_KEYS = [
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
  'direction', 'padding', 'paddingHorizontal',
  'paddingVertical', 'paddingTop', 'paddingBottom',
  'paddingLeft', 'paddingRight', 'paddingStart',
  'paddingEnd', 'paddingBlock', 'paddingBlockStart',
  'paddingBlockEnd', 'paddingInline', 'paddingInlineStart',
  'paddingInlineEnd', 'margin', 'marginHorizontal',
  'marginVertical', 'marginTop', 'marginBottom',
  'marginLeft', 'marginRight', 'marginStart',
  'marginEnd', 'marginBlock', 'marginBlockStart',
  'marginBlockEnd', 'marginInline', 'marginInlineStart',
  'marginInlineEnd', 'flexDirection', 'alignItems',
  'justifyContent', 'alignContent', 'flexWrap',
  'gap', 'rowGap', 'columnGap',
] as const;

const EXPECTED_SCREEN_OMITTED_KEYS = [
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
  'direction', 'padding', 'paddingHorizontal',
  'paddingVertical', 'paddingTop', 'paddingBottom',
  'paddingLeft', 'paddingRight', 'paddingStart',
  'paddingEnd', 'paddingBlock', 'paddingBlockStart',
  'paddingBlockEnd', 'paddingInline', 'paddingInlineStart',
  'paddingInlineEnd', 'margin', 'marginHorizontal',
  'marginVertical', 'marginTop', 'marginBottom',
  'marginLeft', 'marginRight', 'marginStart',
  'marginEnd', 'marginBlock', 'marginBlockStart',
  'marginBlockEnd', 'marginInline', 'marginInlineStart',
  'marginInlineEnd', 'flexDirection', 'alignItems',
  'justifyContent', 'alignContent', 'flexWrap',
  'gap', 'rowGap', 'columnGap',
  'width', 'height', 'minWidth',
  'minHeight', 'maxWidth', 'maxHeight',
  'aspectRatio', 'flex', 'flexGrow',
  'flexShrink', 'flexBasis',
  'alignSelf',
] as const;

const EXPECTED_SECTION_LABEL_OMITTED_KEYS = [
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
  'direction', 'padding', 'paddingHorizontal',
  'paddingVertical', 'paddingTop', 'paddingBottom',
  'paddingLeft', 'paddingRight', 'paddingStart',
  'paddingEnd', 'paddingBlock', 'paddingBlockStart',
  'paddingBlockEnd', 'paddingInline', 'paddingInlineStart',
  'paddingInlineEnd', 'margin', 'marginHorizontal',
  'marginVertical', 'marginTop', 'marginBottom',
  'marginLeft', 'marginRight', 'marginStart',
  'marginEnd', 'marginBlock', 'marginBlockStart',
  'marginBlockEnd', 'marginInline', 'marginInlineStart',
  'marginInlineEnd', 'flexDirection', 'alignItems',
  'justifyContent', 'alignContent', 'flexWrap',
  'gap', 'rowGap', 'columnGap',
] as const;

const EXPECTED_DIVIDER_OMITTED_KEYS = [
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
  'direction', 'padding', 'paddingHorizontal',
  'paddingVertical', 'paddingTop', 'paddingBottom',
  'paddingLeft', 'paddingRight', 'paddingStart',
  'paddingEnd', 'paddingBlock', 'paddingBlockStart',
  'paddingBlockEnd', 'paddingInline', 'paddingInlineStart',
  'paddingInlineEnd', 'margin', 'marginHorizontal',
  'marginVertical', 'marginTop', 'marginBottom',
  'marginLeft', 'marginRight', 'marginStart',
  'marginEnd', 'marginBlock', 'marginBlockStart',
  'marginBlockEnd', 'marginInline', 'marginInlineStart',
  'marginInlineEnd', 'flexDirection', 'alignItems',
  'justifyContent', 'alignContent', 'flexWrap',
  'gap', 'rowGap', 'columnGap',
  'width', 'height', 'minWidth',
  'minHeight', 'maxWidth', 'maxHeight',
  'aspectRatio',
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
] as const;


const EXPECTED_SKELETON_OMITTED_KEYS = [
  ...EXPECTED_STACK_OMITTED_KEYS,
  'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight',
  'aspectRatio', 'flex', 'flexGrow', 'flexBasis',
] as const;
const EXPECTED_BADGE_OMITTED_KEYS = [
  ...EXPECTED_SKELETON_OMITTED_KEYS,
  'alignSelf',
] as const;
// Sheet (DS-7): Card's list plus placement/modal invariants and
// maxHeight (a prop). Independent literals for the additions.
const EXPECTED_SHEET_OMITTED_KEYS = [
  ...EXPECTED_CARD_OMITTED_KEYS,
  'maxHeight', 'pointerEvents', 'position',
  'top', 'bottom', 'left', 'right', 'start', 'end',
  'inset', 'insetBlock', 'insetBlockStart', 'insetBlockEnd',
  'insetInline', 'insetInlineStart', 'insetInlineEnd',
  'zIndex', 'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf',
] as const;

// DS-8 rows/controls (#216): height/min/max-height + border/background/
// effect/arrangement/padding. Independent literal, as above.
const EXPECTED_ROW_OMITTED_KEYS = [
  'height', 'minHeight', 'maxHeight',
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
  'direction', 'flexDirection', 'alignItems',
  'justifyContent', 'alignContent', 'flexWrap',
  'gap', 'rowGap', 'columnGap',
  'padding', 'paddingHorizontal', 'paddingVertical',
  'paddingTop', 'paddingBottom', 'paddingLeft',
  'paddingRight', 'paddingStart', 'paddingEnd',
  'paddingBlock', 'paddingBlockStart', 'paddingBlockEnd',
  'paddingInline', 'paddingInlineStart', 'paddingInlineEnd',
] as const;

type BadgeAllowedKey =
  | 'pointerEvents' | 'cursor' | 'display'
  | 'bottom' | 'end' | 'left'
  | 'right' | 'start' | 'top'
  | 'inset' | 'insetBlock' | 'insetBlockEnd'
  | 'insetBlockStart' | 'insetInline' | 'insetInlineEnd'
  | 'insetInlineStart' | 'position'
  | 'flexShrink' | 'zIndex';

type SkeletonAllowedKey =
  | 'pointerEvents' | 'cursor' | 'display'
  | 'bottom' | 'end' | 'left'
  | 'right' | 'start' | 'top'
  | 'inset' | 'insetBlock' | 'insetBlockEnd'
  | 'insetBlockStart' | 'insetInline' | 'insetInlineEnd'
  | 'insetInlineStart' | 'position' | 'alignSelf'
  | 'flexShrink' | 'zIndex';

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

type CardAllowedKey =
  | 'minHeight' | 'minWidth' | 'maxHeight'
  | 'maxWidth' | 'pointerEvents' | 'cursor'
  | 'display' | 'width' | 'height'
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
  | 'flexBasis' | 'aspectRatio' | 'zIndex';

type StackAllowedKey =
  | 'minHeight' | 'minWidth' | 'maxHeight'
  | 'maxWidth' | 'pointerEvents' | 'cursor'
  | 'display' | 'width' | 'height'
  | 'bottom' | 'end' | 'left'
  | 'right' | 'start' | 'top'
  | 'inset' | 'insetBlock' | 'insetBlockEnd'
  | 'insetBlockStart' | 'insetInline' | 'insetInlineEnd'
  | 'insetInlineStart' | 'position' | 'alignSelf'
  | 'flex' | 'flexGrow' | 'flexShrink'
  | 'flexBasis' | 'aspectRatio' | 'zIndex';

type ScreenAllowedKey =
  | 'pointerEvents' | 'cursor' | 'display'
  | 'bottom' | 'end' | 'left'
  | 'right' | 'start' | 'top'
  | 'inset' | 'insetBlock' | 'insetBlockEnd'
  | 'insetBlockStart' | 'insetInline' | 'insetInlineEnd'
  | 'insetInlineStart' | 'position'
  | 'zIndex';

type SectionLabelAllowedKey =
  | 'minHeight' | 'minWidth' | 'maxHeight'
  | 'maxWidth' | 'pointerEvents' | 'cursor'
  | 'display' | 'width' | 'height'
  | 'bottom' | 'end' | 'left'
  | 'right' | 'start' | 'top'
  | 'inset' | 'insetBlock' | 'insetBlockEnd'
  | 'insetBlockStart' | 'insetInline' | 'insetInlineEnd'
  | 'insetInlineStart' | 'position' | 'alignSelf'
  | 'flex' | 'flexGrow' | 'flexShrink'
  | 'flexBasis' | 'aspectRatio' | 'zIndex';

type DividerAllowedKey =
  | 'pointerEvents' | 'cursor' | 'display'
  | 'bottom' | 'end' | 'left'
  | 'right' | 'start' | 'top'
  | 'inset' | 'insetBlock' | 'insetBlockEnd'
  | 'insetBlockStart' | 'insetInline' | 'insetInlineEnd'
  | 'insetInlineStart' | 'position' | 'alignSelf'
 
  | 'zIndex';

type SheetAllowedKey =
  | 'minHeight' | 'minWidth' | 'maxWidth'
  | 'cursor' | 'display' | 'width' | 'height'
  | 'margin' | 'marginBlock' | 'marginBlockEnd'
  | 'marginBlockStart' | 'marginBottom' | 'marginEnd'
  | 'marginHorizontal' | 'marginInline' | 'marginInlineEnd'
  | 'marginInlineStart' | 'marginLeft' | 'marginRight'
  | 'marginStart' | 'marginTop' | 'marginVertical'
  | 'aspectRatio';

type RowAllowedKey =
  | 'pointerEvents' | 'cursor' | 'display'
  | 'width' | 'minWidth' | 'maxWidth'
  | 'bottom' | 'end' | 'left' | 'right'
  | 'start' | 'top' | 'inset' | 'insetBlock'
  | 'insetBlockEnd' | 'insetBlockStart' | 'insetInline'
  | 'insetInlineEnd' | 'insetInlineStart' | 'margin'
  | 'marginBlock' | 'marginBlockEnd' | 'marginBlockStart'
  | 'marginBottom' | 'marginEnd' | 'marginHorizontal'
  | 'marginInline' | 'marginInlineEnd' | 'marginInlineStart'
  | 'marginLeft' | 'marginRight' | 'marginStart'
  | 'marginTop' | 'marginVertical' | 'position'
  | 'alignSelf' | 'flex' | 'flexGrow'
  | 'flexShrink' | 'flexBasis' | 'aspectRatio'
  | 'zIndex';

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
  Expect<Equal<keyof CardLayoutStyle, CardAllowedKey>>,
  Expect<Equal<keyof StackLayoutStyle, StackAllowedKey>>,
  Expect<Equal<keyof ScreenLayoutStyle, ScreenAllowedKey>>,
  Expect<Equal<keyof SectionLabelLayoutStyle, SectionLabelAllowedKey>>,
  Expect<Equal<keyof DividerLayoutStyle, DividerAllowedKey>>,
  Expect<Equal<keyof BadgeLayoutStyle, BadgeAllowedKey>>,
  Expect<Equal<keyof SkeletonLayoutStyle, SkeletonAllowedKey>>,
  Expect<Equal<keyof SheetLayoutStyle, SheetAllowedKey>>,
  Expect<Equal<keyof RowLayoutStyle, RowAllowedKey>>,
] = [true, true, true, true, true, true, true, true, true, true, true, true];

describe('layoutStyle omitted-key completeness', () => {
  it.each([
    ['Button', BUTTON_OMITTED_STYLE_KEYS, EXPECTED_BUTTON_OMITTED_KEYS],
    [
      'IconButton',
      ICON_BUTTON_OMITTED_STYLE_KEYS,
      EXPECTED_ICON_BUTTON_OMITTED_KEYS,
    ],
    ['Text', TEXT_OMITTED_STYLE_KEYS, EXPECTED_TEXT_OMITTED_KEYS],
    ['Card', CARD_OMITTED_STYLE_KEYS, EXPECTED_CARD_OMITTED_KEYS],
    ['Stack', STACK_OMITTED_STYLE_KEYS, EXPECTED_STACK_OMITTED_KEYS],
    ['Screen', SCREEN_OMITTED_STYLE_KEYS, EXPECTED_SCREEN_OMITTED_KEYS],
    ['SectionLabel', SECTION_LABEL_OMITTED_STYLE_KEYS, EXPECTED_SECTION_LABEL_OMITTED_KEYS],
    ['Divider', DIVIDER_OMITTED_STYLE_KEYS, EXPECTED_DIVIDER_OMITTED_KEYS],
    ['Badge', BADGE_OMITTED_STYLE_KEYS, EXPECTED_BADGE_OMITTED_KEYS],
    ['Skeleton', SKELETON_OMITTED_STYLE_KEYS, EXPECTED_SKELETON_OMITTED_KEYS],
    ['Sheet', SHEET_OMITTED_STYLE_KEYS, EXPECTED_SHEET_OMITTED_KEYS],
    ['Row', ROW_OMITTED_STYLE_KEYS, EXPECTED_ROW_OMITTED_KEYS],
  ] as const)('%s omitted keys match the pinned list exactly', (_name, actual, expected) => {
    expect([...actual]).toEqual([...expected]);
    expect(new Set(actual).size).toBe(actual.length);
  });

  it.each([
    ['Button', BUTTON_STYLE_CLAMP, EXPECTED_BUTTON_OMITTED_KEYS],
    ['IconButton', ICON_BUTTON_STYLE_CLAMP, EXPECTED_ICON_BUTTON_OMITTED_KEYS],
    ['Text', TEXT_STYLE_CLAMP, EXPECTED_TEXT_OMITTED_KEYS],
    ['Card', CARD_STYLE_CLAMP, EXPECTED_CARD_OMITTED_KEYS],
    ['Stack', STACK_STYLE_CLAMP, EXPECTED_STACK_OMITTED_KEYS],
    ['Screen', SCREEN_STYLE_CLAMP, EXPECTED_SCREEN_OMITTED_KEYS],
    ['SectionLabel', SECTION_LABEL_STYLE_CLAMP, EXPECTED_SECTION_LABEL_OMITTED_KEYS],
    ['Divider', DIVIDER_STYLE_CLAMP, EXPECTED_DIVIDER_OMITTED_KEYS],
    ['Badge', BADGE_STYLE_CLAMP, EXPECTED_BADGE_OMITTED_KEYS],
    ['Skeleton', SKELETON_STYLE_CLAMP, EXPECTED_SKELETON_OMITTED_KEYS],
    ['Sheet', SHEET_STYLE_CLAMP, EXPECTED_SHEET_OMITTED_KEYS],
    ['Row', ROW_STYLE_CLAMP, EXPECTED_ROW_OMITTED_KEYS],
  ] as const)('%s runtime clamp resets every pinned key', (_name, clamp, expected) => {
    expect(Object.keys(clamp).sort()).toEqual([...expected].sort());
    expect(Object.values(clamp)).toEqual(expected.map(() => undefined));
  });

  it('DS-6 aliases share their pinned lists by reference', () => {
    expect(CHIP_OMITTED_STYLE_KEYS).toBe(BUTTON_OMITTED_STYLE_KEYS);
    expect(EMPTY_STATE_OMITTED_STYLE_KEYS).toBe(STACK_OMITTED_STYLE_KEYS);
    // Toggle shares IconButton's fixed-box list (DS-8).
    expect(TOGGLE_OMITTED_STYLE_KEYS).toBe(ICON_BUTTON_OMITTED_STYLE_KEYS);
    // Sheet has its own list (DS-7 review): placement keys Card
    // allows must not leak onto a modal surface.
    expect(SHEET_OMITTED_STYLE_KEYS).not.toBe(CARD_OMITTED_STYLE_KEYS);
  });
});

