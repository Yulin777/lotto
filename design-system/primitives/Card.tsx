import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { radius, spacing, type SpacingStep } from '../tokens';
import { CARD_STYLE_CLAMP, type CardLayoutStyle } from './layoutStyle';

export type CardVariant = 'outline' | 'elevated';
export type CardPadding = SpacingStep | 'none';
/** Border emphasis: `strong` for pinned/selected shells (borderStrong). */
export type CardBorderTone = 'default' | 'strong';

export interface CardProps {
  /**
   * `outline` flat default (border + surface, D6 — no silent
   * redesign of the 9 duplicate shells); `elevated` is shadow opt-in.
   */
  variant?: CardVariant;
  /** Border token: `default` (border) or `strong` (borderStrong,
   * the pinned/emphasis shells). Default `default`. */
  borderTone?: CardBorderTone;
  /** Clip children to the radius (overflow hidden), e.g. swipe cards
   * whose content must not paint over the corners. Default off. */
  clip?: boolean;
  /** Padding from the spacing scale. Default `lg` (16, the shells). */
  padding?: CardPadding;
  /** Gap between children from the spacing scale. Default `none`. */
  gap?: SpacingStep | 'none';
  testID?: string;
  /** Layout only (margins, flex, box dims); variant visuals and
   * padding are owned — see layoutStyle.ts. */
  style?: StyleProp<CardLayoutStyle>;
  children: ReactNode;
}

const BORDER_WIDTH = 1;

/**
 * DS Card primitive (DS-3, #211). Non-pressable container only:
 * pressable cards compose a Pressable outside until a migrated
 * screen proves the need (preflight default). No `onPress` in the API.
 */
export function Card({
  variant = 'outline',
  borderTone = 'default',
  clip = false,
  padding = 'lg',
  gap = 'none',
  testID,
  style,
  children,
}: CardProps) {
  const theme = useTheme();
  const themed = useMemo(
    () =>
      StyleSheet.create({
        card: {
          ...CARD_STYLE_CLAMP,
          backgroundColor: theme.colors.surface,
          borderColor: borderTone === 'strong' ? theme.colors.borderStrong : theme.colors.border,
          borderWidth: BORDER_WIDTH,
          borderRadius: radius.lg,
          padding: padding === 'none' ? 0 : spacing[padding],
          gap: gap === 'none' ? 0 : spacing[gap],
          direction: theme.direction,
          opacity: 1,
          overflow: clip ? ('hidden' as const) : ('visible' as const),
          ...(variant === 'elevated' ? theme.shadow.card : null),
        },
      }),
    [theme, variant, borderTone, clip, padding, gap],
  );
  return (
    <View testID={testID} style={[style, themed.card]}>
      {children}
    </View>
  );
}
