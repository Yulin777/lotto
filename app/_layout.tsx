import '../global.css';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';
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

function ThemedShell() {
  const { isDark, colors } = useTheme();
  const { isRTL } = useTranslation();
  const navTheme = useMemo(() => getNavigationTheme(isDark), [isDark]);

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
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
