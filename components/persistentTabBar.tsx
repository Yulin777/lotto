import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname, router } from 'expo-router';
import { Bookmark, Trophy, Plus, BarChart3, User } from 'lucide-react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/lib/theme';

const tabs = [
  { name: 'my-sets', title: 'My Sets', icon: Bookmark, route: '/(tabs)/my-sets' },
  { name: 'results', title: 'Results', icon: Trophy, route: '/(tabs)/results' },
  { name: 'index', title: 'Build', icon: null, route: '/(tabs)/' },
  { name: 'analytics', title: 'Analytics', icon: BarChart3, route: '/(tabs)/analytics' },
  { name: 'profile', title: 'Profile', icon: User, route: '/(tabs)/profile' },
] as const;

function resolveActive(pathname: string): string {
  if (pathname.startsWith('/my-sets')) return 'my-sets';
  if (pathname.startsWith('/results')) return 'results';
  if (pathname.startsWith('/analytics')) return 'analytics';
  if (pathname.startsWith('/profile')) return 'profile';
  return 'index';
}

function CenterBuildButton({
  isActive,
  onPress,
}: {
  isActive: boolean;
  onPress: () => void;
}) {
  const { colors, isDark } = useTheme();
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        scale.value = withTiming(0.93, { duration: 100 });
      }}
      onPressOut={() => {
        scale.value = withTiming(1, { duration: 150 });
      }}
      accessibilityRole="tab"
      accessibilityLabel="Build"
      accessibilityState={{ selected: isActive }}
      style={styles.fabWrapper}
    >
      <Animated.View
        style={[
          styles.fab,
          {
            backgroundColor: colors.primary,
            borderColor: isActive ? colors.primary : colors.border,
            shadowColor: isDark ? '#000000' : '#111113',
          },
          animStyle,
        ]}
      >
        <Plus size={20} color={colors.primaryText} strokeWidth={2.2} />
      </Animated.View>
    </Pressable>
  );
}

export function PersistentTabBar() {
  const pathname = usePathname();
  const { colors } = useTheme();
  const active = resolveActive(pathname);
  const { bottom } = useSafeAreaInsets();

  const handlePress = (route: string) => {
    Haptics.selectionAsync().catch(() => {});
    if (router.canDismiss()) {
      router.dismissAll();
    }
    router.navigate(route as any);
  };

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.border,
          paddingBottom: Math.max(bottom, 8),
        },
      ]}
    >
      {tabs.map((tab) => {
        const isActive = active === tab.name;
        const color = isActive ? colors.tabActive : colors.tabInactive;

        if (tab.name === 'index') {
          return (
            <CenterBuildButton
              key={tab.name}
              isActive={isActive}
              onPress={() => handlePress(tab.route)}
            />
          );
        }

        const Icon = tab.icon!;
        return (
          <Pressable
            key={tab.name}
            onPress={() => handlePress(tab.route)}
            accessibilityRole="tab"
            accessibilityLabel={tab.title}
            accessibilityState={{ selected: isActive }}
            style={styles.tabItem}
          >
            <Icon size={19} color={color} strokeWidth={isActive ? 2.1 : 1.7} />
            <Text
              style={[
                styles.label,
                {
                  color,
                  fontWeight: isActive ? '600' : '500',
                },
              ]}
            >
              {tab.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    alignItems: 'center',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  fabWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 10,
    letterSpacing: 0.1,
  },
  fab: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
});
