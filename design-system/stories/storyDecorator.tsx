import {
  createContext,
  useContext,
  useMemo,
  type ComponentType,
  type ReactNode,
} from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ThemeProvider,
  useTheme,
  type Direction,
  type ResolvedScheme,
  type ThemeMode,
} from '../theme/ThemeProvider';
import { spacing } from '../tokens';

/**
 * Stories-only decorator (DS-2, #210; Storybook wiring DS-4, #212).
 * Lives outside primitives/ so it never ships in the extracted package
 * (#93) and stays dependency-free: the DS boundary forbids importing
 * @storybook/* here, so stories are plain CSF-shaped modules that
 * Storybook picks up via the glob in .rnstorybook/main.ts. Imported
 * only by *.stories.tsx, their render-smoke spec, and the Storybook
 * preview decorator (.rnstorybook/, the one sanctioned deep import).
 *
 * Each story carries exactly one decorator via `story()` below — no
 * meta-level decorator, so dark/RTL stories never stack a light canvas
 * around a dark one. The baked mode/direction are the story's matrix
 * cell; the Storybook global decorator can override them at runtime
 * through StoryEnvContext (light/dark + RTL + font-scale toggles)
 * without editing story files. With no provider (Jest render-smoke)
 * the baked values win, so the pinned matrix is unchanged.
 */
export interface StoryEnv {
  /** Overrides the story's baked scheme when set. */
  scheme?: ResolvedScheme;
  /** Overrides the story's baked direction when set. */
  direction?: Direction;
  /** Type-scale multiplier passed to ThemeProvider. Default 1. */
  fontScale?: number;
}

const StoryEnvContext = createContext<StoryEnv>({});

/** Supplied by the Storybook preview decorator (.rnstorybook/preview.tsx). */
export function StoryEnvProvider({
  value,
  children,
}: {
  value: StoryEnv;
  children: ReactNode;
}) {
  return <StoryEnvContext.Provider value={value}>{children}</StoryEnvContext.Provider>;
}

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

function ThemedStory({
  mode,
  direction,
  children,
}: {
  mode: ThemeMode;
  direction: Direction;
  children: ReactNode;
}) {
  const env = useContext(StoryEnvContext);
  return (
    <ThemeProvider
      mode={env.scheme ?? mode}
      onModeChange={() => {}}
      direction={env.direction ?? direction}
      fontScale={env.fontScale ?? 1}
    >
      <Canvas>{children}</Canvas>
    </ThemeProvider>
  );
}

export function withTheme(mode: ThemeMode = 'light', direction: Direction = 'ltr') {
  return function Decorator(Story: ComponentType) {
    // A component element, not a hook call here: the render-smoke spec
    // invokes Decorator as a plain function, so hooks live in ThemedStory.
    return (
      <ThemedStory mode={mode} direction={direction}>
        <Story />
      </ThemedStory>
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
