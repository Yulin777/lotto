import { useColorScheme } from 'react-native';
import { DefaultTheme, DarkTheme, type Theme as NavTheme } from '@react-navigation/native';
import { useUIStore, type ColorScheme } from '@/features/ui/uiStore';

export type ThemeMode = ColorScheme;
export type ResolvedScheme = 'light' | 'dark';

export interface ThemeColors {
  bg: string;
  surface: string;
  surfaceSecondary: string;
  surfaceElevated: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  primarySubtle: string;
  accent: string;
  accentSubtle: string;
  strong: string;
  strongSubtle: string;
  strongText: string;
  success: string;
  successSubtle: string;
  danger: string;
  dangerSubtle: string;
  cell: string;
  cellBorder: string;
  cellText: string;
  tabBar: string;
  tabActive: string;
  tabInactive: string;
  overlay: string;
  skeleton: string;
  /** Frequency-heatmap extremes (same in both schemes by design). */
  heatHot: string;
  heatCold: string;
}

export const lightColors: ThemeColors = {
  bg: '#FBF7F0',
  surface: '#FFFFFF',
  surfaceSecondary: '#F5EEE6',
  surfaceElevated: '#FAF4EC',
  border: '#EADCD6',
  borderStrong: '#D8C2B9',
  text: '#1C1917',
  textSecondary: '#6B625C',
  textMuted: '#9B9088',
  primary: '#C83232',
  primaryText: '#FFFFFF',
  primarySubtle: '#FCEAEA',
  accent: '#1E5AA8',
  accentSubtle: '#EBF2FC',
  strong: '#D48806',
  strongSubtle: '#FEF4DC',
  strongText: '#FFFFFF',
  success: '#1D8A4E',
  successSubtle: '#E5F6EC',
  danger: '#B91C1C',
  dangerSubtle: '#FEE2E2',
  cell: '#FBF4EF',
  cellBorder: '#E9D4CE',
  cellText: '#29211E',
  tabBar: '#FFFDF9',
  tabActive: '#C83232',
  tabInactive: '#9B9088',
  overlay: 'rgba(28, 25, 23, 0.45)',
  skeleton: '#EFE6DC',
  heatHot: '#C83232',
  heatCold: '#93C5FD',
};

export const darkColors: ThemeColors = {
  bg: '#171514',
  surface: '#201D1B',
  surfaceSecondary: '#282422',
  surfaceElevated: '#2C2725',
  border: '#362F2C',
  borderStrong: '#4A3F3A',
  text: '#E8E2DC',
  textSecondary: '#A39990',
  textMuted: '#756B63',
  // Soft warm slip red chosen so primaryText (#FFF8F6) reaches WCAG AA (~4.65:1).
  // #D9534F (~3.8:1) and #CF4A46 (~4.3:1) fall short against #FFF8F6.
  primary: '#C9413D',
  primaryText: '#FFF8F6',
  primarySubtle: '#331F1E',
  accent: '#6B9FE0',
  accentSubtle: '#1A2536',
  strong: '#E0A038',
  strongSubtle: '#2E220D',
  strongText: '#1A1408',
  success: '#34B36A',
  successSubtle: '#12291C',
  danger: '#F06464',
  dangerSubtle: '#331818',
  cell: '#26211F',
  cellBorder: '#3B302D',
  cellText: '#E8E2DC',
  tabBar: '#1C1917',
  tabActive: '#E0635E',
  tabInactive: '#756B63',
  overlay: 'rgba(0, 0, 0, 0.72)',
  skeleton: '#2E2926',
  heatHot: '#C83232',
  heatCold: '#93C5FD',
};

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

export function useTheme() {
  const mode = useUIStore((s) => s.colorScheme);
  const setMode = useUIStore((s) => s.setColorScheme);
  const systemScheme = useColorScheme();

  const resolvedScheme: ResolvedScheme =
    mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;
  const isDark = resolvedScheme === 'dark';
  const colors = isDark ? darkColors : lightColors;

  return {
    mode,
    setMode,
    resolvedScheme,
    isDark,
    colors,
  };
}
