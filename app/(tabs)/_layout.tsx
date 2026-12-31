import React from 'react';
import { Tabs, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { Bookmark, Trophy, Plus, BarChart3, User } from 'lucide-react-native';
import { DrawDayBanner } from '@/features/drawDay/components/drawDayBanner';
import { isLatestDrawMissingAfterWindow, useDrawDayState } from '@/features/drawDay/useDrawDayState';
import { useSetStore } from '@/features/sets/setStore';
import { useDraws } from '@/features/results/useDraws';
import { useJackpot } from '@/features/results/useJackpot';
import { selectUpcomingJackpot } from '@/lib/jackpotFormat';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';
import { useNow } from '@/lib/useNow';

export default function TabLayout() {
  const { colors, isDark } = useTheme();
  const segments = useSegments();
  const { t } = useTranslation();
  const sets = useSetStore((s) => s.sets);
  const hasSets = sets.length > 0;

  const { latestDraw } = useDraws();
  // The banner decides "results are in" from the latest draw's date and the
  // draw schedule, not from cache freshness (a late backfill is not new).
  const { phase, bannerText } = useDrawDayState(hasSets, latestDraw?.date ?? null);
  const now = useNow();
  const { jackpot, doubleJackpot, drawNumber: jackpotDrawNumber } = useJackpot();
  // Only show a jackpot announced for a draw that has not happened yet.
  const upcoming = selectUpcomingJackpot(
    { jackpot, doubleJackpot, drawNumber: jackpotDrawNumber },
    latestDraw?.drawNumber ?? null,
  );
  // Never show the jackpot of a draw that already closed while its results are missing.
  const jackpotIsPastDraw = isLatestDrawMissingAfterWindow(now, latestDraw?.date ?? null);
  const bannerJackpot =
    upcoming && !jackpotIsPastDraw ? { jackpot: upcoming.jackpot, doubleJackpot: upcoming.doubleJackpot } : null;

  // The draw-day banner paints its red background behind the status bar, so use
  // light (white) status-bar icons while it is visible. Modals cover the banner
  // with the normal screen background, so fall back to the theme style there.
  const modalOpen = segments[0] === 'modal';
  const bannerVisible = phase !== 'inactive';
  const statusBarStyle = bannerVisible && !modalOpen ? 'light' : isDark ? 'light' : 'dark';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={statusBarStyle} />
      <DrawDayBanner phase={phase} bannerText={bannerText} jackpot={bannerJackpot} />
      <Tabs
        screenOptions={{
          tabBarStyle: { display: 'none' },
          headerShown: false,
          sceneStyle: { backgroundColor: colors.bg },
        }}
      >
        <Tabs.Screen
          name="my-sets"
          options={{
            title: t('tabs.mySets'),
            tabBarIcon: ({ color, size }) => <Bookmark size={size - 4} color={color} />,
          }}
        />
        <Tabs.Screen
          name="results"
          options={{
            title: t('tabs.results'),
            tabBarIcon: ({ color, size }) => <Trophy size={size - 4} color={color} />,
          }}
        />
        <Tabs.Screen
          name="index"
          options={{
            title: t('tabs.build'),
            tabBarIcon: ({ color, size }) => <Plus size={size - 2} color={color} />,
            tabBarLabel: () => null,
            tabBarAccessibilityLabel: t('tabs.build'),
          }}
        />
        <Tabs.Screen
          name="analytics"
          options={{
            title: t('tabs.analytics'),
            tabBarIcon: ({ color, size }) => <BarChart3 size={size - 4} color={color} />,
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: t('tabs.profile'),
            tabBarIcon: ({ color, size }) => <User size={size - 4} color={color} />,
          }}
        />
      </Tabs>
    </View>
  );
}
