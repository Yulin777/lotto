import { useColorScheme, Platform } from 'react-native';

/**
 * Returns true when the app should render in dark mode.
 *
 * On native, React Native's `useColorScheme()` tracks the OS preference.
 * On web, NativeWind sets `class="dark"` on `<html>` based on the Tailwind
 * `darkMode: 'class'` config, but RN's `useColorScheme()` reads
 * `matchMedia('prefers-color-scheme: dark')` which may disagree when
 * Chrome DevTools is emulating a mobile device.
 *
 * This hook unifies both sources so inline-style dark mode stays in sync
 * with NativeWind's class-based dark mode on web.
 */
export function useIsDark(): boolean {
  const scheme = useColorScheme();

  if (Platform.OS !== 'web') {
    return scheme === 'dark';
  }

  // On web, prefer NativeWind's class-based detection
  if (typeof document !== 'undefined') {
    return document.documentElement.classList.contains('dark');
  }

  return scheme === 'dark';
}
