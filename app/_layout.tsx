// Adds the web Content-Security-Policy as early as possible (#48).
import '../lib/webCsp';
import '../global.css';
import { useFonts } from 'expo-font';
import { ErrorBoundary as RouterErrorBoundary, Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ThemeProvider as NavigationThemeProvider } from '@react-navigation/native';
import { ThemeProvider as DesignSystemThemeProvider } from '@/design-system';
import { StatusBar } from 'expo-status-bar';
import { Providers } from '@/components/providers';
import { PersistentTabBar } from '@/components/persistentTabBar';
import { useTheme, getNavigationTheme } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';
import { useUIStore } from '@/features/ui/uiStore';
import { captureError } from '@/lib/telemetry';
import { applyDocumentLanguage } from '@/lib/webDocument';

// A render error used to disappear into the dev console (#40). This keeps the
// router's own boundary UI and reports the error first, tagged so it is easy to
// tell apart from the handled failures lib/telemetry reports directly.
export function ErrorBoundary(props: ErrorBoundaryProps) {
  useEffect(() => {
    captureError(props.error, { tags: { boundary: 'root' } });
  }, [props.error]);
  return <RouterErrorBoundary {...props} />;
}

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

// The single-page web build does not use +html.tsx, so set the viewport and
// browser theme color here. viewport-fit=cover exposes the safe-area insets.
function useWebBrowserChrome(themeColor: string) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const viewport = document.querySelector('meta[name="viewport"]');
    const content = viewport?.getAttribute('content') ?? 'width=device-width, initial-scale=1';
    if (viewport && !content.includes('viewport-fit=cover')) {
      viewport.setAttribute('content', `${content}, viewport-fit=cover`);
    }
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', themeColor);
  }, [themeColor]);
}

function WebFrame({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  if (Platform.OS !== 'web') return <>{children}</>;

  // React Native Web renders modals in portals directly under <body>.
  // Phones are always full-bleed. A Pixel can report a CSS viewport a little
  // wider than 480px when Display size is reduced (the 1080px screenshot scales
  // like ~483 CSS px), so the 30rem column and its side shadow must not start at
  // 481px. The cap and edge shadow apply only from 600px up. The html background
  // is the tab bar color so any area below the app matches the tab bar.
  const webStyles = `
html, body, * {
  scrollbar-width: none !important;
}
html::-webkit-scrollbar, body::-webkit-scrollbar, *::-webkit-scrollbar {
  display: none !important;
  width: 0 !important;
  height: 0 !important;
}
html {
  background-color: ${colors.tabBar};
}
body, #root, #lotto-web-frame {
  background-color: ${colors.bg};
}
#lotto-web-frame, #lotto-web-column, [aria-modal="true"] {
  border: 0;
  outline: none;
  box-shadow: none;
}
#lotto-web-column {
  max-width: none !important;
  width: 100% !important;
}
#lotto-tab-bar {
  padding-bottom: max(8px, env(safe-area-inset-bottom, 0px)) !important;
}
@media (min-width: 600px) {
  #lotto-web-column {
    max-width: 30rem !important;
    box-shadow: 1px 0 0 ${colors.border}, -1px 0 0 ${colors.border}, 0 0 24px rgba(28, 25, 23, 0.08);
  }
  [aria-modal="true"] {
    width: 100%;
    max-width: 30rem !important;
    margin-left: auto !important;
    margin-right: auto !important;
    overflow: hidden;
  }
}
`;

  return (
    <View nativeID="lotto-web-frame" style={{ flex: 1, height: '100%', backgroundColor: colors.bg }}>
      <style dangerouslySetInnerHTML={{ __html: webStyles }} />
      <View
        nativeID="lotto-web-column"
        style={{
          flex: 1,
          height: '100%',
          maxWidth: '30rem',
          width: '100%',
          alignSelf: 'center',
          overflow: 'hidden',
          backgroundColor: colors.bg,
        }}
      >
        {children}
      </View>
    </View>
  );
}

function ThemedShell() {
  const mode = useUIStore((s) => s.colorScheme);
  const setMode = useUIStore((s) => s.setColorScheme);
  const { isRTL } = useTranslation();
  return (
    <DesignSystemThemeProvider mode={mode} onModeChange={setMode} direction={isRTL ? 'rtl' : 'ltr'}>
      <ThemedShellInner />
    </DesignSystemThemeProvider>
  );
}

function ThemedShellInner() {
  const { isDark, colors } = useTheme();
  const { isRTL, language } = useTranslation();
  // The document's lang and dir follow the active language on web (#225), on first
  // load and on every switch: screen readers and browser translation read them.
  useEffect(() => {
    applyDocumentLanguage(language, isRTL);
  }, [language, isRTL]);
  const navTheme = useMemo(() => getNavigationTheme(isDark), [isDark]);
  useWebBrowserChrome(colors.primary);

  return (
    <NavigationThemeProvider value={navTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <WebFrame>
        <View style={{ flex: 1, backgroundColor: colors.bg, direction: isRTL ? 'rtl' : 'ltr' }}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bg },
              animation: 'fade',
              animationDuration: 180,
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
            <Stack.Screen
              name="modal"
              options={{
                presentation: 'containedTransparentModal',
                animation: 'slide_from_bottom',
                animationDuration: 260,
                contentStyle: { backgroundColor: 'transparent' },
              }}
            />
          </Stack>
          <PersistentTabBar />
        </View>
      </WebFrame>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });
  // The language lives in persisted storage, which rehydrates asynchronously. Without
  // waiting for it, the first frame renders in the default (Hebrew, right to left) and
  // then flips to the saved language: a full-screen mirror on every cold start for
  // anyone whose choice is not Hebrew (#72 review).
  // Read the hydration flag as an external store rather than mirroring it into state:
  // hydration can finish between the render and an effect, and a mirrored flag then
  // never updates - a blank screen instead of a flash (#72 review).
  const hydrated = useSyncExternalStore(
    (onChange) => useUIStore.persist.onFinishHydration(onChange),
    () => useUIStore.persist.hasHydrated(),
    () => false,
  );

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded || !hydrated) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Providers>
        <ThemedShell />
      </Providers>
    </GestureHandlerRootView>
  );
}
