import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import {
  darkColors,
  iconSizes,
  layers,
  lightColors,
  motion,
  radius,
  shadow,
  spacing,
  typography,
  type IconSizes,
  type Layers,
  type Motion,
  type Radius,
  type Shadow,
  type Spacing,
  type ThemeColors,
  type Typography,
} from '../tokens';

/** User-selected mode. Injected by the app; the DS owns no store (DS-1). */
export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedScheme = 'light' | 'dark';
/**
 * Layout direction, injected like mode (DS-2, #210): the app drives RTL
 * from language via a `direction` style, not I18nManager, so primitives
 * cannot read it from the platform. The DS owns no i18n state.
 */
export type Direction = 'ltr' | 'rtl';

export interface Theme {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  resolvedScheme: ResolvedScheme;
  isDark: boolean;
  direction: Direction;
  isRtl: boolean;
  /** Injected type-scale multiplier (DS-4, #212). 1 = token values. */
  fontScale: number;
  colors: ThemeColors;
  spacing: Spacing;
  radius: Radius;
  typography: Typography;
  shadow: Shadow;
  motion: Motion;
  layers: Layers;
  iconSizes: IconSizes;
}

const ThemeContext = createContext<Theme | null>(null);

export interface ThemeProviderProps {
  /** Injected mode, e.g. from the app's UI store. DS never imports it. */
  mode: ThemeMode;
  onModeChange: (mode: ThemeMode) => void;
  /** Injected layout direction, e.g. from the app's language. Default ltr. */
  direction?: Direction;
  /**
   * Injected type-scale multiplier, default 1. React Native has no API
   * to override the OS font scale, so the Storybook font-scale
   * decorator (DS-4, #212) simulates Dynamic Type / Android font size
   * by scaling the typography tokens (fontSize/lineHeight/
   * letterSpacing) — the same values the OS multiplier acts on, while
   * spacing/icon sizes stay fixed, as they do under OS scaling. The
   * app does not pass this; OS scaling still applies on top of the
   * rendered sizes, so catalog values are relative, not absolute.
   */
  fontScale?: number;
  children: ReactNode;
}

/** Typography tokens at `fontScale`; identity at 1 (no re-render churn). */
function scaledTypography(fontScale: number): Typography {
  if (fontScale === 1) return typography;
  const scaleStep = (step: Typography[keyof Typography]) => ({
    ...step,
    fontSize: step.fontSize * fontScale,
    lineHeight: Math.round(step.lineHeight * fontScale),
    ...(step.letterSpacing !== undefined
      ? { letterSpacing: step.letterSpacing * fontScale }
      : null),
  });
  return Object.freeze({
    display: scaleStep(typography.display),
    title: scaleStep(typography.title),
    heading: scaleStep(typography.heading),
    body: scaleStep(typography.body),
    bodySm: scaleStep(typography.bodySm),
    captionSm: scaleStep(typography.captionSm),
    caption: scaleStep(typography.caption),
    overline: scaleStep(typography.overline),
  });
}

export function ThemeProvider({
  mode,
  onModeChange,
  direction = 'ltr',
  fontScale = 1,
  children,
}: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  if (!Number.isFinite(fontScale) || fontScale <= 0) {
    throw new Error(`ThemeProvider fontScale must be a positive number, got ${fontScale}`);
  }
  const value = useMemo<Theme>(() => {
    const resolvedScheme: ResolvedScheme =
      mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;
    const isDark = resolvedScheme === 'dark';
    return {
      mode,
      setMode: onModeChange,
      resolvedScheme,
      isDark,
      direction,
      isRtl: direction === 'rtl',
      fontScale,
      colors: isDark ? darkColors : lightColors,
      spacing,
      radius,
      typography: scaledTypography(fontScale),
      shadow,
      motion,
      layers,
      iconSizes,
    };
  }, [mode, onModeChange, direction, fontScale, systemScheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Null outside the provider. Transition-only surface for the lib/theme
 * shim and bare-rendered tests; removed with the shim in DS-9. App code
 * uses useTheme(). */
export function useThemeIfProvided(): Theme | null {
  return useContext(ThemeContext);
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme must be used within design-system ThemeProvider');
  }
  return theme;
}
