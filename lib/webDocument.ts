import { Platform } from 'react-native';

/**
 * The document's own language, for the web build (#225).
 *
 * The app renders Hebrew by default, but the single-page export shipped
 * `<html lang="en">` with no `dir`, so screen readers read Hebrew as English,
 * browser translation offered to translate Hebrew into Hebrew, and RTL CSS that
 * keys off the document rather than the container saw LTR.
 *
 * `document` is a parameter so the behaviour is testable without a browser.
 */
export function applyDocumentLanguage(
  language: string,
  rtl: boolean,
  doc: Document | undefined = typeof document === 'undefined' ? undefined : document,
  platform: string = Platform.OS,
): void {
  if (platform !== 'web' || !doc) return;
  const root = doc.documentElement;
  if (!root) return;
  root.lang = language;
  root.dir = rtl ? 'rtl' : 'ltr';
}
