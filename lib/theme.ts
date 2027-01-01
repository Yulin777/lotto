/**
 * Transition shim (DS-1, #209): tokens and theming now live in
 * design-system/; this module re-exports them for unmigrated screens and
 * keeps the app-coupled pieces (navigation theme, UI-store fallback) that
 * the DS boundary forbids. Shrinks as screens migrate; deleted in DS-9.
 */
import { useColorScheme } from 'react-native';
import { DefaultTheme, DarkTheme, type Theme as NavTheme } from '@react-navigation/native';
import { useUIStore } from '@/features/ui/uiStore';
import { isRTL, normalizeLanguage } from './i18n';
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
  useThemeIfProvided,
  type Theme,
} from '@/design-system';

export { darkColors, lightColors } from '@/design-system';
export type { ThemeColors, ThemeMode, ResolvedScheme } from '@/design-system';

export function getNavigationTheme(isDark: boolean): NavTheme {
  const c = isDark ? darkColors : lightColors;
  const base = isDark ? DarkTheme : DefaultTheme;
  return {
    ...base,
    dark: isDark,
    colors: {
      ...base.colors,
      primary: c.primary,
      background: c.bg,
      card: c.surface,
      text: c.text,
      border: c.border,
      notification: c.accent,
    },
  };
}

/**
 * Inside the app root the DS ThemeProvider (mode injected from the UI store
 * in app/_layout.tsx) is the source. Outside it — unit tests rendering a
 * themed component bare — fall back to reading the store directly, exactly
 * as pre-DS useTheme did, so no screen or spec changes behavior in DS-1.
 */
export function useTheme(): Theme {
  const fromProvider = useThemeIfProvided();
  const mode = useUIStore((s) => s.colorScheme);
  const setMode = useUIStore((s) => s.setColorScheme);
  const language = useUIStore((s) => s.language);
  const systemScheme = useColorScheme();

  if (fromProvider) return fromProvider;

  const resolvedScheme = mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;
  const isDark = resolvedScheme === 'dark';
  const rtl = isRTL(normalizeLanguage(language));
  return {
    mode,
    setMode,
    resolvedScheme,
    isDark,
    direction: rtl ? 'rtl' : 'ltr',
    isRtl: rtl,
    fontScale: 1,
    colors: isDark ? darkColors : lightColors,
    spacing,
    radius,
    typography,
    shadow,
    motion,
    layers,
    iconSizes,
  };
}
