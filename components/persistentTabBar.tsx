import { useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname, router } from 'expo-router';
import { Bookmark, Trophy, Plus, BarChart3, User } from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  cancelAnimation,
  useReducedMotion,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/lib/theme';
import { MAX_FONT_SCALE } from '@/lib/textScale';
import { useTranslation, type TranslationKey } from '@/lib/i18n';
import { isDrawDay } from '@/lib/drawSchedule';
import { useNow } from '@/lib/useNow';

const tabs: readonly { name: string; titleKey: TranslationKey; icon: typeof Bookmark | null; route: string }[] = [
  { name: 'my-sets', titleKey: 'tabs.mySets', icon: Bookmark, route: '/(tabs)/my-sets' },
  { name: 'results', titleKey: 'tabs.results', icon: Trophy, route: '/(tabs)/results' },
  { name: 'index', titleKey: 'tabs.build', icon: null, route: '/(tabs)/' },
  { name: 'analytics', titleKey: 'tabs.analytics', icon: BarChart3, route: '/(tabs)/analytics' },
  { name: 'profile', titleKey: 'tabs.profile', icon: User, route: '/(tabs)/profile' },
];

function resolveActive(pathname: string): string {
  if (pathname.startsWith('/my-sets')) return 'my-sets';
  if (pathname.startsWith('/results')) return 'results';
  if (pathname.startsWith('/analytics')) return 'analytics';
  if (pathname.startsWith('/profile')) return 'profile';
  return 'index';
}

function CenterBuildButton({
  isActive,
  drawDay,
  onPress,
}: {
  isActive: boolean;
  drawDay: boolean;
  onPress: () => void;
}) {
  const { colors, isDark } = useTheme();
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (!drawDay) {
      cancelAnimation(pulse);
      pulse.value = 0;
      return;
    }
    if (reduceMotion) {
      cancelAnimation(pulse);
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(withTiming(1, { duration: 1000 }), -1, true);
    return () => cancelAnimation(pulse);
  }, [drawDay, reduceMotion, pulse]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: drawDay ? (reduceMotion ? 0.45 : 0.15 + pulse.value * 0.45) : 0,
    transform: [{ scale: drawDay && !reduceMotion ? 1 + pulse.value * 0.12 : 1 }],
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
      accessibilityLabel={t('tabs.build')}
      accessibilityState={{ selected: isActive }}
      style={styles.fabWrapper}
    >
      <View style={styles.fabContainer}>
        {drawDay && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.fabPulseRing,
              { borderColor: colors.strong },
              ringStyle,
            ]}
          />
        )}
        <Animated.View
          style={[
            styles.fab,
            {
              backgroundColor: colors.primary,
              borderColor: isActive ? colors.primary : colors.border,
              shadowColor: isDark ? '#000000' : colors.text,
            },
            animStyle,
          ]}
        >
          <Plus size={20} color={colors.primaryText} strokeWidth={2.2} />
        </Animated.View>
      </View>
    </Pressable>
  );
}

export function PersistentTabBar() {
  const pathname = usePathname();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const active = resolveActive(pathname);
  const { bottom } = useSafeAreaInsets();
  const drawDay = isDrawDay(useNow());

  const handlePress = (route: string) => {
    Haptics.selectionAsync().catch(() => {});
    if (router.canDismiss()) {
      router.dismissAll();
    }
    router.navigate(route as any);
  };

  return (
    <View
      nativeID="lotto-tab-bar"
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
        const title = t(tab.titleKey);

        if (tab.name === 'index') {
          return (
            <CenterBuildButton
              key={tab.name}
              isActive={isActive}
              drawDay={drawDay}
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
            accessibilityLabel={title}
            accessibilityState={{ selected: isActive }}
            style={styles.tabItem}
          >
            <Icon size={19} color={color} strokeWidth={isActive ? 2.1 : 1.7} />
            <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={[
                styles.label,
                {
                  color,
                  fontWeight: isActive ? '600' : '500',
                },
              ]}
            >
              {title}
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
  fabContainer: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabPulseRing: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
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
