import { useState, useEffect } from 'react';
import { View, Pressable, Text, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Monitor, Sun, Moon } from 'lucide-react-native';
import { useTheme, type ThemeMode } from '@/lib/theme';
import { useTranslation, type TranslationKey } from '@/lib/i18n';

const options: { labelKey: TranslationKey; value: ThemeMode; icon: typeof Sun }[] = [
  { labelKey: 'theme.system', value: 'system', icon: Monitor },
  { labelKey: 'theme.light', value: 'light', icon: Sun },
  { labelKey: 'theme.dark', value: 'dark', icon: Moon },
];

export function ThemeToggle() {
  const { mode, setMode, colors } = useTheme();
  const { t } = useTranslation();
  const [containerWidth, setContainerWidth] = useState(0);
  const activeIndex = Math.max(0, options.findIndex((o) => o.value === mode));
  const translateX = useSharedValue(0);

  const padding = 3;
  const segmentWidth = containerWidth > 0 ? (containerWidth - padding * 2) / options.length : 0;

  useEffect(() => {
    if (segmentWidth > 0) {
      translateX.value = withTiming(activeIndex * segmentWidth, {
        duration: 200,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [activeIndex, segmentWidth, translateX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const handleLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    setContainerWidth(width);
    const sw = (width - padding * 2) / options.length;
    translateX.value = activeIndex * sw;
  };

  return (
    <View
      accessibilityRole="radiogroup"
      onLayout={handleLayout}
      style={{
        flexDirection: 'row',
        direction: 'ltr',
        backgroundColor: colors.surfaceSecondary,
        borderRadius: 12,
        padding,
        borderWidth: 1,
        borderColor: colors.border,
        position: 'relative',
      }}
    >
      {segmentWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: padding,
              // eslint-disable-next-line lotto/no-physical-direction -- toggle row is forced LTR (direction ltr); highlight slides from the physical left
              left: padding,
              bottom: padding,
              width: segmentWidth,
              borderRadius: 9,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
            },
            indicatorStyle,
          ]}
        />
      )}
      {options.map((opt) => {
        const isActive = mode === opt.value;
        const Icon = opt.icon;
        const color = isActive ? colors.text : colors.textSecondary;
        const label = t(opt.labelKey);
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: isActive }}
            accessibilityLabel={label}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setMode(opt.value);
            }}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              minHeight: 40,
              zIndex: 1,
            }}
          >
            <Icon size={14} color={color} strokeWidth={isActive ? 2.1 : 1.7} />
            <Text
              style={{
                fontSize: 13,
                fontWeight: isActive ? '600' : '500',
                color,
              }}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
