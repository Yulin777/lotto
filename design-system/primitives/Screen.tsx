import { useMemo, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { spacing, type SpacingStep } from '../tokens';
import { SCREEN_STYLE_CLAMP, type ScreenLayoutStyle } from './layoutStyle';

export type ScreenEdge = 'top' | 'bottom' | 'start' | 'end';

export interface ScreenProps {
  /** Optional header slot, rendered above the content (composition). */
  header?: ReactNode;
  /** Scrollable content. Default off. */
  scroll?: boolean;
  /** Keyboard-avoiding wrapper. Default off. */
  keyboardAvoiding?: boolean;
  /** Safe-area edges to inset. Default top+bottom (tab screens pass
   * `edges={['top']}` — the tab bar owns the bottom inset). */
  edges?: ScreenEdge[];
  /** Content padding from the spacing scale. Default `lg`. */
  padding?: SpacingStep | 'none';
  /** Gap between content children. Default `none`. */
  gap?: SpacingStep | 'none';
  testID?: string;
  style?: StyleProp<ScreenLayoutStyle>;
  children: ReactNode;
}

const EDGE_MAP: Record<ScreenEdge, Edge> = {
  top: 'top',
  bottom: 'bottom',
  start: 'left',
  end: 'right',
};

/**
 * DS Screen primitive (DS-3, #211). Owns safe-area insets, the `bg`
 * background token and an optional header slot. No navigation logic,
 * no store reads — direction/mode arrive via ThemeProvider.
 * `react-native-safe-area-context` is imported only here (boundary
 * lint, like lucide in icons.ts); it is a peer dep at extraction.
 *
 * Logical edges: `start`/`end` map through the injected direction,
 * so RTL screens inset the correct physical sides.
 *
 * Requires an ancestor `SafeAreaProvider` (app root; DS-4's catalog
 * decorator must provide one from outside design-system/ — the
 * boundary bars the stories decorator from importing safe-area).
 * Without it, inset behavior is platform/library-defined — do not
 * rely on it. `keyboardAvoiding` uses iOS `padding`
 * behavior; on Android it is a no-op wrapper (the platform resizes
 * the window itself) — pinned in Screen.spec.
 *
 * The header slot gets the same horizontal padding as content (no
 * vertical padding); full-bleed headers compose inside `children`
 * with `padding="none"` instead.
 */
export function Screen({
  header,
  scroll = false,
  keyboardAvoiding = false,
  edges = ['top', 'bottom'],
  padding = 'lg',
  gap = 'none',
  testID,
  style,
  children,
}: ScreenProps) {
  const theme = useTheme();
  const physicalEdges = edges.map((edge) =>
    edge === 'start' || edge === 'end'
      ? theme.isRtl
        ? EDGE_MAP[edge === 'start' ? 'end' : 'start']
        : EDGE_MAP[edge]
      : EDGE_MAP[edge],
  );
  const themed = useMemo(
    () =>
      StyleSheet.create({
        root: {
          ...SCREEN_STYLE_CLAMP,
          flex: 1,
          backgroundColor: theme.colors.bg,
          direction: theme.direction,
          opacity: 1,
        },
        content: {
          padding: padding === 'none' ? 0 : spacing[padding],
          gap: gap === 'none' ? 0 : spacing[gap],
        },
        header: {
          paddingHorizontal: padding === 'none' ? 0 : spacing[padding],
        },
        scrollContent: {
          padding: padding === 'none' ? 0 : spacing[padding],
          gap: gap === 'none' ? 0 : spacing[gap],
          flexGrow: 1,
        },
      }),
    [theme, padding, gap],
  );
  const content = scroll ? (
    <ScrollView
      testID={testID ? `${testID}-scroll` : undefined}
      style={styles.flex}
      contentContainerStyle={themed.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View testID={testID ? `${testID}-content` : undefined} style={[styles.flex, themed.content]}>
      {children}
    </View>
  );
  const body = (
    <>
      {header ? (
        <View testID={testID ? `${testID}-header` : undefined} style={themed.header}>
          {header}
        </View>
      ) : null}
      {content}
    </>
  );
  return (
    <SafeAreaView testID={testID} edges={physicalEdges} style={[style, themed.root]}>
      {keyboardAvoiding ? (
        <KeyboardAvoidingView
          testID={testID ? `${testID}-keyboard` : undefined}
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
