import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, ThemeProvider, radius, spacing, useTheme, type Direction } from '@/design-system';
import { StoryEnvProvider, type StoryEnv } from '../design-system/stories/storyDecorator';

/**
 * Global Storybook decorator (DS-4, #212): light/dark + RTL +
 * font-scale toggles for every story. GestureHandlerRootView and
 * SafeAreaProvider are NOT repeated here: the entry
 * (.rnstorybook/index.tsx) already wraps StorybookUIRoot in both,
 * so stories inherit them — a nested SafeAreaProvider would measure
 * its own frame below the toggle chrome and give Screen stories
 * insets relative to the story area instead of the device.
 *
 * The toggles live in the decorator itself, not Storybook globals, so
 * they work on device with no web companion. They feed StoryEnv,
 * which each story's baked decorator reads as an override: "Story"
 * keeps the story's matrix cell (VariantsDark stays dark), picking
 * Light/Dark/LTR/RTL overrides it. Font scale simulates OS text
 * scaling via ThemeProvider's typography multiplier (RN has no API
 * to override the OS scale); the chrome itself is not scaled so the
 * controls stay usable at 200%.
 */
type SchemeChoice = 'story' | 'light' | 'dark';
type DirectionChoice = 'story' | Direction;

const FONT_SCALES = [0.85, 1, 1.3, 1.6, 2] as const;

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

function Chip({ label, selected, onPress }: ChipProps) {
  const theme = useTheme();
  const themed = useMemo(
    () =>
      StyleSheet.create({
        chip: {
          backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
          borderColor: selected ? theme.colors.primary : theme.colors.border,
        },
      }),
    [theme, selected],
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, themed.chip]}
    >
      <Text variant="caption" tone={selected ? 'onPrimary' : 'secondary'}>
        {label}
      </Text>
    </Pressable>
  );
}

function ToggleRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text variant="caption" tone="secondary">
        {label}
      </Text>
      {children}
    </View>
  );
}

export function StoryEnvDecorator({ children }: { children: ReactNode }) {
  const [scheme, setScheme] = useState<SchemeChoice>('story');
  const [direction, setDirection] = useState<DirectionChoice>('story');
  const [fontScale, setFontScale] = useState<number>(1);

  const env: StoryEnv = {
    ...(scheme !== 'story' ? { scheme } : null),
    ...(direction !== 'story' ? { direction } : null),
    fontScale,
  };

  return (
    <View style={styles.root}>
      <ThemeProvider
        mode={scheme === 'story' ? 'light' : scheme}
        onModeChange={() => {}}
        direction={direction === 'story' ? 'ltr' : direction}
      >
        <Chrome
          scheme={scheme}
          direction={direction}
          fontScale={fontScale}
          onScheme={setScheme}
          onDirection={setDirection}
          onFontScale={setFontScale}
        />
      </ThemeProvider>
      <View style={styles.story}>
        <StoryEnvProvider value={env}>{children}</StoryEnvProvider>
      </View>
    </View>
  );
}

interface ChromeProps {
  scheme: SchemeChoice;
  direction: DirectionChoice;
  fontScale: number;
  onScheme: (choice: SchemeChoice) => void;
  onDirection: (choice: DirectionChoice) => void;
  onFontScale: (scale: number) => void;
}

function Chrome({ scheme, direction, fontScale, onScheme, onDirection, onFontScale }: ChromeProps) {
  const theme = useTheme();
  const themed = useMemo(
    () =>
      StyleSheet.create({
        chrome: {
          backgroundColor: theme.colors.surface,
          borderBottomColor: theme.colors.border,
          direction: theme.direction,
        },
      }),
    [theme],
  );
  return (
    <View style={[styles.chrome, themed.chrome]}>
      <ToggleRow label="Scheme">
        <Chip label="Story" selected={scheme === 'story'} onPress={() => onScheme('story')} />
        <Chip label="Light" selected={scheme === 'light'} onPress={() => onScheme('light')} />
        <Chip label="Dark" selected={scheme === 'dark'} onPress={() => onScheme('dark')} />
      </ToggleRow>
      <ToggleRow label="Direction">
        <Chip label="Story" selected={direction === 'story'} onPress={() => onDirection('story')} />
        <Chip label="LTR" selected={direction === 'ltr'} onPress={() => onDirection('ltr')} />
        <Chip label="RTL" selected={direction === 'rtl'} onPress={() => onDirection('rtl')} />
      </ToggleRow>
      <ToggleRow label="Font">
        {FONT_SCALES.map((scale) => (
          <Chip
            key={scale}
            label={`${Math.round(scale * 100)}%`}
            selected={fontScale === scale}
            onPress={() => onFontScale(scale)}
          />
        ))}
      </ToggleRow>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  story: { flex: 1 },
  chrome: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  chip: {
    // Same 44pt touch-target floor the DS holds its pressables to
    // (MIN_TOUCH_TARGET in primitives/buttonVariants.ts; not in the
    // barrel, so the literal is pinned by StoryEnvDecorator.spec).
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
