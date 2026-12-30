import { useState, useEffect } from 'react';
import { View, Pressable, Text, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/lib/theme';
import { useTranslation, type AppLanguage } from '@/lib/i18n';

// Language names are always shown in their own language.
const options: { label: string; value: AppLanguage }[] = [
  { label: 'English', value: 'en' },
  { label: 'עברית', value: 'he' },
];

export function LanguageToggle() {
  const { colors } = useTheme();
  const { language, setLanguage, t } = useTranslation();
  const [containerWidth, setContainerWidth] = useState(0);
  const activeIndex = Math.max(0, options.findIndex((o) => o.value === language));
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
      accessibilityLabel={t('language.selectorA11y')}
      onLayout={handleLayout}
      // Keep option order fixed (English | עברית) regardless of layout direction.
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
        const isActive = language === opt.value;
        const color = isActive ? colors.text : colors.textSecondary;
        return (
          <Pressable
            key={opt.value}
            testID={`language-option-${opt.value}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: isActive }}
            accessibilityLabel={opt.label}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              if (!isActive) setLanguage?.(opt.value);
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
            <Text
              style={{
                fontSize: 13,
                fontWeight: isActive ? '600' : '500',
                color,
              }}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
