/**
 * JS-accessible color tokens for non-NativeWind contexts
 * (Lucide icon props, StyleSheet code not yet migrated, etc.)
 *
 * Primary source of truth: tailwind.config.js
 * Keep these values in sync with the tailwind color tokens.
 */
export const C = {
  // Semantic tokens — light mode defaults
  primary: '#DC2626',
  primaryDark: '#EF4444',
  primaryLight: '#FEE2E2',

  strong: '#F59E0B',
  strongDark: '#FBBF24',

  success: '#22C55E',
  miss: '#9CA3AF',
  pro: '#7C3AED',

  // Analytics accents
  even: '#1D4ED8',
  evenLight: '#93C5FD',
  cold: '#93C5FD',
  hot: '#DC2626',

  bg: '#F5F5F7',
  bgDark: '#0C0C12',
  surface: '#FFFFFF',
  surfaceElevated: '#F8F8FA',
  surfaceElevatedDark: '#24242F',
  text: '#1A1A2E',
  textSecondary: '#6B7280',
  textMuted: '#9CA3AF',
  border: '#E5E7EB',
  borderDark: '#3A3A4A',

  borderLight: '#F3F4F6',

  surfaceDark: '#1A1A24',

  cell: '#F0F0F5',
  cellDark: '#262636',

  tabActive: '#DC2626',
  tabInactive: '#9CA3AF',

  // Contextual aliases used by existing screens
  active: '#22C55E',
  pending: '#F59E0B',
  past: '#94A3B8',
  regular: '#F97316',
  doubleLotto: '#DC2626',
  goldBg: '#FFF7ED',
  goldText: '#92400E',
  goldBorder: '#FDE68A',
};

// Legacy export for template components (modal, not-found)
const Colors = {
  light: { text: '#000', background: '#fff', tint: C.primary, tabIconDefault: '#ccc', tabIconSelected: C.primary },
  dark: { text: '#fff', background: '#000', tint: '#fff', tabIconDefault: '#ccc', tabIconSelected: '#fff' },
};
export default Colors;
