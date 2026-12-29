import { Platform } from 'react-native';

export function getLayoutWidth(width: number): number {
  if (Platform.OS !== 'web') return width;
  const rootFontSize =
    typeof document !== 'undefined'
      ? parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      : 16;
  return Math.min(width, 30 * rootFontSize);
}
