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
  children: ReactNode;
}

export function ThemeProvider({ mode, onModeChange, direction = 'ltr', children }: ThemeProviderProps) {
  const systemScheme = useColorScheme();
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
      colors: isDark ? darkColors : lightColors,
      spacing,
      radius,
      typography,
      shadow,
      motion,
      layers,
      iconSizes,
    };
  }, [mode, onModeChange, direction, systemScheme]);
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
