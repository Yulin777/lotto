import { useMemo, type ComponentType, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ThemeProvider,
  useTheme,
  type Direction,
  type ThemeMode,
} from '../theme/ThemeProvider';
import { spacing } from '../tokens';

/**
 * Stories-only decorator (DS-2, #210). Lives outside primitives/ so it
 * never ships in the extracted package (#93). Storybook itself lands
 * in DS-4 (#212) with global light/dark + RTL + font-scale decorators;
 * until then stories are dependency-free CSF-shaped modules (the DS
 * boundary forbids importing @storybook/* here) that DS-4 picks up.
 * Imported only by *.stories.tsx and their render-smoke spec.
 *
 * Each story carries exactly one decorator via `story()` below — no
 * meta-level decorator, so dark/RTL stories never stack a light canvas
 * around a dark one.
 */
function Canvas({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const themed = useMemo(
    () =>
      StyleSheet.create({
        canvas: { backgroundColor: theme.colors.bg, direction: theme.direction },
      }),
    [theme],
  );
  return <View style={[styles.canvas, themed.canvas]}>{children}</View>;
}

export function withTheme(mode: ThemeMode = 'light', direction: Direction = 'ltr') {
  return function Decorator(Story: ComponentType) {
    return (
      <ThemeProvider mode={mode} onModeChange={() => {}} direction={direction}>
        <Canvas>
          <Story />
        </Canvas>
      </ThemeProvider>
    );
  };
}

/** One story, one decorator: `export const Dark = story(() => ..., 'dark')`. */
export function story(
  render: ComponentType,
  mode: ThemeMode = 'light',
  direction: Direction = 'ltr',
) {
  return { render, decorators: [withTheme(mode, direction)] };
}

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.md,
    alignItems: 'flex-start',
  },
});
