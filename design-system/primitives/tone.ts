import { createContext } from 'react';
import type { ThemeColors } from '../tokens';

/**
 * Semantic foreground tones shared by Text and Icon (DS-2, #210).
 * `default` is the main text color; it is deliberately not called
 * `primary`, which already means the brand fill (variant + token).
 *
 * There is no `muted` tone: `textMuted` is 2.92:1 (light) / 3.50:1
 * (dark) on bg — below AA for normal text in both schemes and below
 * even large-text 3:1 in light. The token stays for non-text uses
 * (inactive tab, placeholders); text that must be read uses
 * `secondary` (5.58/6.51:1). `success` is 4.10:1 in light: large
 * text, status labels and icons only there, not body copy (dark
 * passes AA at 6.76:1). `strong` (2.62:1 on strongSubtle light) is
 * icon/status-graphic only, never text — it exists so Badge's icon
 * slot can carry the full-strength tone its label cannot (DS-6).
 * Pinned by the tone-contrast spec.
 */
export type Tone = 'default' | 'secondary' | 'danger' | 'success' | 'accent' | 'onPrimary' | 'strong';

const TONE_TOKENS: Record<Tone, keyof ThemeColors> = {
  default: 'text',
  secondary: 'textSecondary',
  danger: 'danger',
  success: 'success',
  accent: 'accent',
  onPrimary: 'primaryText',
  strong: 'strong',
};

export function toneColor(colors: ThemeColors, tone: Tone): string {
  return colors[TONE_TOKENS[tone]];
}

/**
 * Label tone provided by Button so composed children/icon slots inherit
 * a readable tone by default instead of silently rendering dark text
 * on the primary fill. Explicit `tone` props still win.
 */
export const LabelToneContext = createContext<Tone | null>(null);
