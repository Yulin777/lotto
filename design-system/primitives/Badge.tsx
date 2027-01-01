import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { iconSizes, radius, spacing, type ThemeColors } from '../tokens';
import { BUTTON_BORDER_WIDTH, assertAccessibleName } from './buttonVariants';
import { BADGE_STYLE_CLAMP, type BadgeLayoutStyle } from './layoutStyle';
import { Text, type TextTone } from './Text';
import { LabelToneContext, type Tone } from './tone';

/** Status tones for Pro/status pills (DS-6, #215). */
export type BadgeTone = 'neutral' | 'primary' | 'accent' | 'success' | 'danger' | 'strong';

interface BadgeStyle {
  backgroundColor: string;
  borderColor: string;
  labelTone: TextTone;
  /** Icon slot tone: full-strength where the label cannot be. */
  iconTone: Tone;
}

/**
 * Label contrast (caption text, WCAG AA in both schemes):
 * - neutral: textSecondary on surfaceSecondary 5.18/5.50:1.
 * - primary: primaryText on primary 5.31/4.65:1 (solid, Pro pill).
 * - accent: accent on accentSubtle 6.05/5.63:1.
 * - danger: danger on dangerSubtle 5.30/5.22:1.
 * - success/strong: the tone color on its subtle fill fails AA in
 *   light (3.90 / 2.62:1), so the label is `default` text on the
 *   subtle fill (15.59/12.02 and 15.98/12.10:1) and the full-strength
 *   tone carries the border + icon slot. Meaning never rides on
 *   color alone: the label text says the status.
 */
function resolveBadgeTone(colors: ThemeColors, tone: BadgeTone): BadgeStyle {
  switch (tone) {
    case 'neutral':
      return { backgroundColor: colors.surfaceSecondary, borderColor: colors.border, labelTone: 'secondary', iconTone: 'secondary' };
    case 'primary':
      return { backgroundColor: colors.primary, borderColor: colors.primary, labelTone: 'onPrimary', iconTone: 'onPrimary' };
    case 'accent':
      return { backgroundColor: colors.accentSubtle, borderColor: colors.accent, labelTone: 'accent', iconTone: 'accent' };
    case 'success':
      return { backgroundColor: colors.successSubtle, borderColor: colors.success, labelTone: 'default', iconTone: 'success' };
    case 'danger':
      return { backgroundColor: colors.dangerSubtle, borderColor: colors.danger, labelTone: 'danger', iconTone: 'danger' };
    case 'strong':
      return { backgroundColor: colors.strongSubtle, borderColor: colors.strong, labelTone: 'default', iconTone: 'strong' };
  }
}

export interface BadgeProps {
  tone?: BadgeTone;
  /** Icon slot composed from the curated set (D3). */
  icon?: ReactNode;
  testID?: string;
  /** Layout only (flexShrink/position); pill + alignSelf owned. */
  style?: StyleProp<BadgeLayoutStyle>;
  children: string | number;
}

/**
 * DS Badge primitive (DS-6, #215): non-interactive status pill.
 * No onPress/role in the API — a pressable pill is Chip/Button.
 * The label is plain text for screen readers; no live region is
 * set, so a status change does not interrupt (callers that must
 * announce compose their own live region outside).
 */
export function Badge({ tone = 'neutral', icon, testID, style, children }: BadgeProps) {
  const theme = useTheme();
  assertAccessibleName(String(children), 'Badge');
  const palette = resolveBadgeTone(theme.colors, tone);
  const themed = useMemo(
    () =>
      StyleSheet.create({
        badge: {
          ...BADGE_STYLE_CLAMP,
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'flex-start',
          gap: spacing.xs,
          paddingHorizontal: spacing.sm,
          paddingVertical: spacing.xs,
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
          borderWidth: BUTTON_BORDER_WIDTH,
          borderRadius: radius.pill,
          direction: theme.direction,
          opacity: 1,
        },
        slot: { width: iconSizes.sm, height: iconSizes.sm },
      }),
    [theme.direction, palette],
  );
  return (
    <View testID={testID} style={[style, themed.badge]}>
      <LabelToneContext.Provider value={palette.iconTone}>
        {icon !== undefined ? <View style={[styles.slot, themed.slot]}>{icon}</View> : null}
        <Text variant="caption" tone={palette.labelTone} weight="600">
          {String(children)}
        </Text>
      </LabelToneContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { alignItems: 'center', justifyContent: 'center' },
});
