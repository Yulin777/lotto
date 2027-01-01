import { useMemo } from 'react';
import { StyleSheet, View, type StyleProp } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { spacing, type SpacingStep } from '../tokens';
import { DIVIDER_STYLE_CLAMP, type DividerLayoutStyle } from './layoutStyle';

export type DividerOrientation = 'horizontal' | 'vertical';

export interface DividerProps {
  orientation?: DividerOrientation;
  /** Inset from the start/end edges (horizontal) or top/bottom
   * (vertical), from the spacing scale. Default `none`. */
  inset?: SpacingStep | 'none';
  testID?: string;
  style?: StyleProp<DividerLayoutStyle>;
}

/**
 * DS Divider primitive (DS-3, #211). Decorative for accessibility:
 * hidden from screen readers (`accessible={false}` +
 * `importantForAccessibility="no-hide-descendants"`), because section
 * structure belongs to headings/labels, not hairlines.
 */
export function Divider({ orientation = 'horizontal', inset = 'none', testID, style }: DividerProps) {
  const theme = useTheme();
  const insetValue = inset === 'none' ? 0 : spacing[inset];
  const themed = useMemo(
    () =>
      StyleSheet.create({
        divider: {
          ...DIVIDER_STYLE_CLAMP,
          backgroundColor: theme.colors.border,
          opacity: 1,
          ...(orientation === 'horizontal'
            ? {
                height: StyleSheet.hairlineWidth,
                alignSelf: 'stretch' as const,
                marginStart: insetValue,
                marginEnd: insetValue,
              }
            : {
                width: StyleSheet.hairlineWidth,
                alignSelf: 'stretch' as const,
                marginTop: insetValue,
                marginBottom: insetValue,
              }),
        },
      }),
    [theme.colors.border, orientation, insetValue],
  );
  return (
    <View
      testID={testID}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[style, themed.divider]}
    />
  );
}
