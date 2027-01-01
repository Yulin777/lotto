/**
 * Non-color token scales (DS-1, #209). All lengths are unitless dp numbers
 * (React Native's only length unit); see docs/decisions/2027-01-01-design-system.md
 * for the units table and the D1 web-transform rule.
 */

/** 4pt grid. Gaps/padding round to the nearest step during migration. */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export type Spacing = typeof spacing;
export type SpacingStep = keyof Spacing;

/** Cell radii (2-4dp) stay lotto-local; they are not a DS scale step. */
export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;
export type Radius = typeof radius;
export type RadiusStep = keyof Radius;

export interface TypeStep {
  readonly fontSize: number;
  readonly fontWeight: '500' | '600';
  readonly lineHeight: number;
  readonly letterSpacing?: number;
  readonly textTransform?: 'uppercase';
}

// Source table (D1): line-height ratios are stored HERE, in source, so the
// future web transform reads exact ratios instead of reverse-engineering
// them from rounded dp. The shipped TypeStep carries computed dp only
// (decision doc units table: "ship the computed dp").
const typeSource = {
  display: { fontSize: 28, fontWeight: '600', lineHeightRatio: 1.2, letterSpacing: -0.6 },
  title: { fontSize: 20, fontWeight: '600', lineHeightRatio: 1.25, letterSpacing: -0.4 },
  heading: { fontSize: 17, fontWeight: '600', lineHeightRatio: 1.3 },
  body: { fontSize: 15, fontWeight: '500', lineHeightRatio: 1.4 },
  bodySm: { fontSize: 13.5, fontWeight: '500', lineHeightRatio: 1.4 },
  captionSm: { fontSize: 12.5, fontWeight: '500', lineHeightRatio: 1.4 },
  caption: { fontSize: 12, fontWeight: '500', lineHeightRatio: 1.35 },
  overline: { fontSize: 11, fontWeight: '600', lineHeightRatio: 1.3, letterSpacing: 0.8, textTransform: 'uppercase' },
} as const;

function typeStep(source: (typeof typeSource)[keyof typeof typeSource]): TypeStep {
  const { lineHeightRatio, ...rest } = source;
  return Object.freeze({
    ...rest,
    lineHeight: Math.round(source.fontSize * lineHeightRatio),
  });
}

/**
 * Type scale consolidated from 23 observed sizes. Half-steps 13.5/12.5 are
 * named steps, not noise (D4): migration is a rename, zero visual change.
 * Weights are 500/600 only; 700/800 retire.
 */
export const typography = Object.freeze({
  display: typeStep(typeSource.display),
  title: typeStep(typeSource.title),
  heading: typeStep(typeSource.heading),
  body: typeStep(typeSource.body),
  bodySm: typeStep(typeSource.bodySm),
  captionSm: typeStep(typeSource.captionSm),
  caption: typeStep(typeSource.caption),
  overline: typeStep(typeSource.overline),
});
export type Typography = typeof typography;
export type TypeStepName = keyof Typography;

/**
 * Paired iOS/Android depth (D6: flat Card is default, shadow is opt-in).
 * shadowColor is a raw value by necessity: RN shadow color cannot be a
 * semantic surface token without tinting depth per scheme; black at low
 * opacity reads correctly on both palettes.
 */
export const shadow = {
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  sheet: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 8,
  },
} as const;
export type Shadow = typeof shadow;

/** Durations in ms. Animated primitives must respect reduced motion. */
export const motion = { fast: 120, base: 200, slow: 320 } as const;
export type Motion = typeof motion;

/** Named stacking layers; no magic zIndex numbers in screens. */
export const layers = { base: 0, raised: 1, sheet: 10, toast: 20 } as const;
export type Layers = typeof layers;

/** Icon size tokens (D3). */
export const iconSizes = { sm: 16, md: 20, lg: 24 } as const;
export type IconSizes = typeof iconSizes;
export type IconSize = keyof IconSizes;
