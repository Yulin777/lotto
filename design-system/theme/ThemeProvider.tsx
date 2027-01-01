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

export interface Theme {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  resolvedScheme: ResolvedScheme;
  isDark: boolean;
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
  children: ReactNode;
}

export function ThemeProvider({ mode, onModeChange, children }: ThemeProviderProps) {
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
      colors: isDark ? darkColors : lightColors,
      spacing,
      radius,
      typography,
      shadow,
      motion,
      layers,
      iconSizes,
    };
  }, [mode, onModeChange, systemScheme]);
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
