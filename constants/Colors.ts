/**
 * JS-accessible color tokens kept in sync with lib/theme.ts and tailwind.config.js.
 * Prefer useTheme() from '@/lib/theme' in components so Light / Dark / System react dynamically.
 *
 * Palette: "Editorial Ticket" — warm cream Israeli Lotto (מפעל הפיס) slip paper,
 * muted slip red primary, restrained cobalt accent, warm ochre Strong Number.
 */
export const C = {
  // Semantic tokens — Editorial Ticket
  primary: '#C83232',
  primaryDark: '#C9413D',
  primaryLight: '#FCEAEA',

  accent: '#1E5AA8',
  accentDark: '#6B9FE0',

  strong: '#D48806',
  strongDark: '#E0A038',

  success: '#1D8A4E',
  danger: '#B91C1C',
  miss: '#9B9088',
  pro: '#1E5AA8',

  // Analytics accents
  even: '#1E5AA8',
  evenLight: '#6B9FE0',
  cold: '#93C5FD',
  hot: '#C83232',

  bg: '#FBF7F0',
  bgDark: '#171514',
  surface: '#FFFFFF',
  surfaceDark: '#201D1B',
  surfaceElevated: '#F5EEE6',
  surfaceElevatedDark: '#282422',
  text: '#1C1917',
  textDark: '#E8E2DC',
  textSecondary: '#6B625C',
  textMuted: '#9B9088',
  border: '#EADCD6',
  borderDark: '#362F2C',
  borderLight: '#F5EEE6',

  cell: '#FBF4EF',
  cellDark: '#26211F',

  tabActive: '#C83232',
  tabActiveDark: '#E0635E',
  tabInactive: '#9B9088',

  // Contextual aliases used by existing screens
  active: '#1D8A4E',
  pending: '#D48806',
  past: '#9B9088',
  regular: '#1E5AA8',
  strongBg: '#FEF4DC',
  strongText: '#8A5804',
  strongBorder: '#F6DFA6',
};

const tintColorLight = '#C83232';
const tintColorDark = '#E0635E';

export default {
  light: {
    text: '#1C1917',
    background: '#FBF7F0',
    tint: tintColorLight,
    tabIconDefault: '#9B9088',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#E8E2DC',
    background: '#171514',
    tint: tintColorDark,
    tabIconDefault: '#756B63',
    tabIconSelected: tintColorDark,
  },
};
