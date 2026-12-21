import { useTheme } from '@/lib/theme';

/**
 * Returns true when the app should render in dark mode.
 * Unified with the persisted Light / Dark / System theme preference.
 */
export function useIsDark(): boolean {
  return useTheme().isDark;
}
