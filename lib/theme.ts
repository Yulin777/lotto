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
}

export const lightColors: ThemeColors = {
  bg: '#FAF9F7',
  surface: '#FFFFFF',
  surfaceSecondary: '#F3F3F5',
  surfaceElevated: '#F7F7F9',
  border: '#E6E6EA',
  borderStrong: '#D0D0D8',
  text: '#111113',
  textSecondary: '#666670',
  textMuted: '#9898A2',
  primary: '#111113',
  primaryText: '#FFFFFF',
  primarySubtle: '#EFEFF2',
  accent: '#4F46E5',
  accentSubtle: '#EEF2FF',
  strong: '#D97706',
  strongSubtle: '#FEF3C7',
  strongText: '#FFFFFF',
  success: '#16A34A',
  successSubtle: '#DCFCE7',
  danger: '#DC2626',
  dangerSubtle: '#FEE2E2',
  cell: '#F3F3F5',
  cellBorder: '#E6E6EA',
  cellText: '#111113',
  tabBar: '#FFFFFF',
  tabActive: '#111113',
  tabInactive: '#9898A2',
  overlay: 'rgba(17, 17, 19, 0.45)',
  skeleton: '#EBEBEF',
};

export const darkColors: ThemeColors = {
  bg: '#161618',
  surface: '#1E1E22',
  surfaceSecondary: '#25252A',
  surfaceElevated: '#25252A',
  border: '#2C2C33',
  borderStrong: '#3A3A43',
  text: '#E2E2E6',
  textSecondary: '#9898A2',
  textMuted: '#6E6E78',
  primary: '#D4D4DA',
  primaryText: '#161618',
  primarySubtle: '#2A2A30',
  accent: '#818CF8',
  accentSubtle: '#1E1E36',
  strong: '#E0A040',
  strongSubtle: '#2E210A',
  strongText: '#1A1408',
  success: '#22C55E',
  successSubtle: '#0F291A',
  danger: '#EF4444',
  dangerSubtle: '#2E1212',
  cell: '#25252A',
  cellBorder: '#2C2C33',
  cellText: '#E2E2E6',
  tabBar: '#1A1A1E',
  tabActive: '#E2E2E6',
  tabInactive: '#6E6E78',
  overlay: 'rgba(0, 0, 0, 0.72)',
  skeleton: '#2A2A30',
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
