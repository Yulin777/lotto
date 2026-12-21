/**
 * JS-accessible color tokens kept in sync with lib/theme.ts and tailwind.config.js.
 * Prefer useTheme() from '@/lib/theme' in components so Light / Dark / System react dynamically.
 */
export const C = {
  // Semantic tokens — minimalist monochrome primary + refined accents
  primary: '#111113',
  primaryDark: '#D4D4DA',
  primaryLight: '#EFEFF2',

  accent: '#4F46E5',
  accentDark: '#818CF8',

  strong: '#D97706',
  strongDark: '#E0A040',

  success: '#16A34A',
  danger: '#DC2626',
  miss: '#9898A2',
  pro: '#4F46E5',

  // Analytics accents
  even: '#4F46E5',
  evenLight: '#818CF8',
  cold: '#93C5FD',
  hot: '#DC2626',

  bg: '#FAF9F7',
  bgDark: '#161618',
  surface: '#FFFFFF',
  surfaceDark: '#1E1E22',
  surfaceElevated: '#F3F3F5',
  surfaceElevatedDark: '#25252A',
  text: '#111113',
  textDark: '#E2E2E6',
  textSecondary: '#666670',
  textMuted: '#9898A2',
  border: '#E6E6EA',
  borderDark: '#2C2C33',
  borderLight: '#F3F3F5',

  cell: '#F3F3F5',
  cellDark: '#25252A',

  tabActive: '#111113',
  tabActiveDark: '#E2E2E6',
  tabInactive: '#9898A2',

  // Contextual aliases used by existing screens
  active: '#16A34A',
  pending: '#D97706',
  past: '#9898A2',
  regular: '#4F46E5',
  strongBg: '#FEF3C7',
  strongText: '#92400E',
  strongBorder: '#FDE68A',
};

const tintColorLight = '#111113';
const tintColorDark = '#E2E2E6';

export default {
  light: {
    text: '#111113',
    background: '#FAF9F7',
    tint: tintColorLight,
    tabIconDefault: '#9898A2',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#E2E2E6',
    background: '#161618',
    tint: tintColorDark,
    tabIconDefault: '#6E6E78',
    tabIconSelected: tintColorDark,
  },
};
