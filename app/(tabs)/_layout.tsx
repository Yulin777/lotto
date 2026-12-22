import React from 'react';
import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { Bookmark, Trophy, Plus, BarChart3, User } from 'lucide-react-native';
import { DrawDayBanner } from '@/features/drawDay/components/drawDayBanner';
import { useDrawDayState } from '@/features/drawDay/useDrawDayState';
import { useSetStore } from '@/features/sets/setStore';
import { useDraws } from '@/features/results/useDraws';
import { isResultStale } from '@/lib/drawSchedule';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';

export default function TabLayout() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const sets = useSetStore((s) => s.sets);
  const hasSets = sets.length > 0;

  const { latestDraw } = useDraws();
  const hasNewResults = !!latestDraw && !isResultStale(latestDraw.date);

  const { phase, bannerText } = useDrawDayState(hasSets, hasNewResults);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <DrawDayBanner phase={phase} bannerText={bannerText} />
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
