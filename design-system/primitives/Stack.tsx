import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { spacing, type SpacingStep } from '../tokens';
import { STACK_STYLE_CLAMP, type StackLayoutStyle } from './layoutStyle';

/** Closed alignment enums — no free-form style arrangement (DS-3). */
export type StackAlign = 'start' | 'center' | 'end' | 'stretch' | 'baseline';
export type StackJustify =
  | 'start'
  | 'center'
  | 'end'
  | 'space-between'
  | 'space-around'
  | 'space-evenly';

export interface StackProps {
  /** Gap between children from the spacing scale only. Default `none`. */
  gap?: SpacingStep | 'none';
  align?: StackAlign;
  justify?: StackJustify;
  wrap?: boolean;
  testID?: string;
  /** Layout only (flex sizing, box dims, position). No margins or
   * padding — spacing belongs to the parent's gap/padding. */
  style?: StyleProp<StackLayoutStyle>;
  children: ReactNode;
}

const ALIGN = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
  baseline: 'baseline',
} as const;
const JUSTIFY = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  'space-between': 'space-between',
  'space-around': 'space-around',
  'space-evenly': 'space-evenly',
} as const;

function useStackStyle(
  direction: 'row' | 'column',
  gap: SpacingStep | 'none',
  align: StackAlign | undefined,
  justify: StackJustify | undefined,
  wrap: boolean,
) {
  const theme = useTheme();
  return useMemo(
    () =>
      StyleSheet.create({
        stack: {
          ...STACK_STYLE_CLAMP,
          flexDirection: direction,
          gap: gap === 'none' ? 0 : spacing[gap],
          ...(align ? { alignItems: ALIGN[align] } : null),
          ...(justify ? { justifyContent: JUSTIFY[justify] } : null),
          flexWrap: wrap ? ('wrap' as const) : ('nowrap' as const),
          direction: theme.direction,
          opacity: 1,
        },
      }),
    [theme.direction, direction, gap, align, justify, wrap],
  );
}

/**
 * DS Stack/Row primitives (DS-3, #211). Gap-token-only spacing, no
 * margin props: the parent owns spacing, which is what makes the
 * duplicate card shells composable without visual change. `row`
 * follows the injected direction (RTL rows run right-to-left).
 */
export function Stack({ gap = 'none', align, justify, wrap = false, testID, style, children }: StackProps) {
  const themed = useStackStyle('column', gap, align, justify, wrap);
  return (
    <View testID={testID} style={[style, themed.stack]}>
      {children}
    </View>
  );
}

export function Row({ gap = 'none', align, justify, wrap = false, testID, style, children }: StackProps) {
  const themed = useStackStyle('row', gap, align, justify, wrap);
  return (
    <View testID={testID} style={[style, themed.stack]}>
      {children}
    </View>
  );
}
