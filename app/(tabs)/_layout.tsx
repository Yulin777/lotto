import React, { useEffect } from 'react';
import { Tabs } from 'expo-router';
import { View, StyleSheet, useColorScheme } from 'react-native';
import { Bookmark, Trophy, Plus, BarChart3, User } from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';
import { useReducedMotion } from 'react-native-reanimated';
import { C } from '@/constants/Colors';
import { DrawDayBanner } from '@/features/drawDay/components/drawDayBanner';
import { useDrawDayState } from '@/features/drawDay/useDrawDayState';
import { useSetStore } from '@/features/sets/setStore';
import { useDraws } from '@/features/results/useDraws';
import { isResultStale } from '@/lib/drawSchedule';


function CenterFab({ isDrawDay, isDark }: { isDrawDay: boolean; isDark: boolean }) {
  const reduceMotion = useReducedMotion();
  const glowOpacity = useSharedValue(0);

  useEffect(() => {
    if (!isDrawDay) {
      cancelAnimation(glowOpacity);
      glowOpacity.value = withTiming(0, { duration: 300 });
      return;
    }

    if (reduceMotion) {
      glowOpacity.value = 0.5;
      return;
    }

    glowOpacity.value = withRepeat(
      withTiming(0.6, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [isDrawDay, reduceMotion, glowOpacity]);

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  return (
    <View style={{ width: 54, height: 54, marginBottom: 16 }}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: -6,
            left: -6,
            width: 66,
            height: 66,
            borderRadius: 33,
            backgroundColor: C.primary,
          },
          glowStyle,
        ]}
      />
      <View style={[styles.centerFab, isDark && styles.centerFabDark, { marginBottom: 0 }]}>
        <Plus size={24} color="#fff" />
      </View>
    </View>
  );
}

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const sets = useSetStore((s) => s.sets);
  const hasSets = sets.length > 0;

  // hasNewResults: latest draw exists and is still fresh (not stale)
  const { latestDraw } = useDraws();
  const hasNewResults = !!latestDraw && !isResultStale(latestDraw.date);

  const { phase, bannerText } = useDrawDayState(hasSets, hasNewResults);
  const isDrawDayActive = phase !== 'inactive';

  return (
    <View style={{ flex: 1 }}>
      <DrawDayBanner phase={phase} bannerText={bannerText} />
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: C.tabActive,
          tabBarInactiveTintColor: C.tabInactive,
          tabBarStyle: [styles.tabBar, isDark && styles.tabBarDark],
          tabBarLabelStyle: styles.tabLabel,
          headerShown: false,
        }}
      >
        <Tabs.Screen
          name="my-sets"
          options={{
            title: 'My Sets',
            tabBarIcon: ({ color, size }) => <Bookmark size={size - 4} color={color} />,
          }}
        />
        <Tabs.Screen
          name="results"
          options={{
            title: 'Results',
            tabBarIcon: ({ color, size }) => <Trophy size={size - 4} color={color} />,
          }}
        />
        <Tabs.Screen
          name="index"
          options={{
            title: 'Build',
            tabBarIcon: () => (
              <CenterFab isDrawDay={isDrawDayActive} isDark={isDark} />
            ),
            tabBarLabel: () => null,
            tabBarAccessibilityLabel: 'Build',
          }}
        />
        <Tabs.Screen
          name="analytics"
          options={{
            title: 'Analytics',
            tabBarIcon: ({ color, size }) => <BarChart3 size={size - 4} color={color} />,
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color, size }) => <User size={size - 4} color={color} />,
          }}
        />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: C.surface,
    borderTopColor: C.border,
    height: 85,
    paddingTop: 8,
    paddingBottom: 28,
  },
  tabBarDark: {
    backgroundColor: C.surfaceDark,
    borderTopColor: C.borderDark,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  centerFab: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: C.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  centerFabDark: {
    backgroundColor: C.primaryDark,
  },
});
