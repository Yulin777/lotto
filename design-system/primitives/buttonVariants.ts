import { spacing, type ThemeColors } from '../tokens';
import type { TextTone } from './Text';

/** Minimum touch target (pt) guaranteed by Button/IconButton at every size. */
export const MIN_TOUCH_TARGET = 44;

/**
 * Primitive-local constants (DS-2): no DS token scale covers these yet;
 * named here so extraction (#93) inherits them documented, not magic.
 * Heights: sm is the 44pt floor, md/lg step by spacing.xs.
 */
export const BUTTON_HEIGHTS = {
  sm: MIN_TOUCH_TARGET,
  md: MIN_TOUCH_TARGET + spacing.xs,
  lg: MIN_TOUCH_TARGET + spacing.sm,
} as const;
export const BUTTON_BORDER_WIDTH = 1;
/** Pressed feedback is scale, not opacity: opacity composites the label
 * toward the background and drops primary/destructive below AA
 * (4.11–4.33:1 at 0.85). Scale preserves resting contrast exactly. */
export const PRESSED_SCALE = 0.98;
/** Disabled is WCAG-exempt from contrast minimums; dimming is the cue. */
export const DISABLED_OPACITY = 0.5;

/** Button/IconButton visual variants (DS-2, #210), shared so the two
 * primitives can never drift apart on what "primary" looks like. */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';

export interface ButtonVariantStyle {
  backgroundColor: string;
  borderColor: string;
  /** Foreground tone for the label/icon; readable on the fill (AA). */
  labelTone: TextTone;
}

/**
 * Every variant carries a 1dp border (transparent where invisible) so
 * switching variants never shifts layout.
 *
 * Label contrast (WCAG, computed from the DS-1 token values, resting
 * and pressed — pressed is scale-only, so identical):
 * - primary: primaryText on primary = 5.31:1 light, 4.65:1 dark (AA).
 * - destructive: danger on dangerSubtle = 5.30:1 light, 5.22:1 dark
 *   (AA). A solid danger fill was rejected: no `dangerText` token
 *   exists and primaryText on dark danger is ~2.9:1.
 * - ghost: accent label on transparent (app bg) = 6.38:1 light,
 *   6.64:1 dark (AA). A brand-primary label fails AA in dark (3.73:1).
 * - secondary: text on surface = 17.49:1 light, 13.04:1 dark.
 *
 * Boundary contrast (WCAG 1.4.11): destructive border is full-strength
 * `danger` (6.06/5.82:1 on bg) so the control edge is visible, not
 * just its label. Secondary's `borderStrong` edge is 1.59–1.79:1 —
 * accepted: the label identifies the control and a stronger border
 * would change the app's existing secondary-button look during
 * migration; revisit if a border token with >=3:1 lands. Ghost has
 * no boundary by design.
 */
export function resolveButtonVariant(
  colors: ThemeColors,
  variant: ButtonVariant,
): ButtonVariantStyle {
  switch (variant) {
    case 'primary':
      return {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
        labelTone: 'onPrimary',
      };
    case 'secondary':
      return {
        backgroundColor: colors.surface,
        borderColor: colors.borderStrong,
        labelTone: 'default',
      };
    case 'ghost':
      return {
        backgroundColor: 'transparent',
        borderColor: 'transparent',
        labelTone: 'accent',
      };
    case 'destructive':
      return {
        backgroundColor: colors.dangerSubtle,
        borderColor: colors.danger,
        labelTone: 'danger',
      };
  }
}

/**
 * True when a label carries visible text. Zero-width/format characters
 * (ZWSP, ZWNJ/ZWJ, bidi controls, word joiner, BOM, soft hyphen) are
 * stripped first: `"\u200b"` survives `trim()` but names nothing
 * (#229 round 2).
 */
export function isNonEmptyLabel(name: string | undefined): name is string {
  if (name === undefined) return false;
  return name.replace(/[\u00ad\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, '').trim() !== '';
}

/**
 * Accessible-name guard (#92): presence is type-enforced, content is
 * not — a dynamic label (`t(key)` on a missing key) can still resolve
 * to ''. Button resolves its fallback (derived string label) before
 * calling this, so reaching here empty means no name exists at all.
 * Throws in dev so it is caught before release; in production it warns
 * and the empty name ships — the type + dev throw are the guard, there
 * is no production fallback left to apply at this point.
 */
export function assertAccessibleName(name: string | undefined, component: string): void {
  if (isNonEmptyLabel(name)) return;
  const message = `${component}: accessibilityLabel must be a non-empty string`;
  if (__DEV__) throw new Error(message);
  console.warn(message);
}
