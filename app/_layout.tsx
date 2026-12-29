import '../global.css';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ThemeProvider } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { Providers } from '@/components/providers';
import { PersistentTabBar } from '@/components/persistentTabBar';
import { useTheme, getNavigationTheme } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

function WebFrame({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  if (Platform.OS !== 'web') return <>{children}</>;

  // React Native Web renders modals in portals directly under <body>.
  const webStyles = `
html, body, #root {
  background-color: ${colors.bg};
}
#lotto-web-frame, #lotto-web-column, [aria-modal="true"] {
  border: 0;
  outline: none;
  box-shadow: none;
}
@media not all and (max-width: 30rem) {
  #lotto-web-column {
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
  const { isDark, colors } = useTheme();
  const { isRTL } = useTranslation();
  const navTheme = useMemo(() => getNavigationTheme(isDark), [isDark]);

  return (
    <ThemeProvider value={navTheme}>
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
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Providers>
        <ThemedShell />
      </Providers>
    </GestureHandlerRootView>
  );
}
