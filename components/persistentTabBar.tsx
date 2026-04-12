import { View, Text, Pressable, StyleSheet, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname, router } from 'expo-router';
import { Bookmark, Trophy, Plus, BarChart3, User } from 'lucide-react-native';
import { C } from '@/constants/Colors';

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

export function PersistentTabBar() {
  const pathname = usePathname();
  const isDark = useColorScheme() === 'dark';
  const active = resolveActive(pathname);
  const { bottom } = useSafeAreaInsets();

  const handlePress = (route: string) => {
    // Dismiss any open modals first
    if (router.canDismiss()) {
      router.dismissAll();
    }
    router.navigate(route as any);
  };

  return (
    <View style={[styles.bar, isDark && styles.barDark, { paddingBottom: Math.max(bottom, 4) }]}>
      {tabs.map((tab) => {
        const isActive = active === tab.name;
        const color = isActive ? C.tabActive : C.tabInactive;

        if (tab.name === 'index') {
          return (
            <Pressable
              key={tab.name}
              onPress={() => handlePress(tab.route)}
              accessibilityRole="tab"
              accessibilityLabel="Build"
              accessibilityState={{ selected: isActive }}
              style={styles.fabWrapper}
            >
              <View style={[styles.fab, isDark && styles.fabDark]}>
                <Plus size={22} color="#fff" />
              </View>
            </Pressable>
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
            <Icon size={20} color={color} />
            <Text style={[styles.label, { color }]}>{tab.title}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: C.surface,
    borderTopColor: C.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
    alignItems: 'center',
  },
  barDark: {
    backgroundColor: C.surfaceDark,
    borderTopColor: C.borderDark,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  fabWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -28,
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
  },
  fab: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: C.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  fabDark: {
    backgroundColor: C.primaryDark,
  },
});
