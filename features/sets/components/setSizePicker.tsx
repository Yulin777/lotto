import { useTranslation } from '@/lib/i18n';
import { View, Pressable, Text } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

const SET_SIZES = [6, 8, 10, 12] as const;
type ValidSetSize = (typeof SET_SIZES)[number];

interface SetSizePickerProps {
  value: ValidSetSize;
  onChange: (size: ValidSetSize) => void;
}

export function SetSizePicker({ value, onChange }: SetSizePickerProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View
      accessibilityRole="radiogroup"
      style={{ flexDirection: 'row', direction: 'ltr', gap: 8, paddingHorizontal: 16 }}
    >
      {SET_SIZES.map((size) => {
        const isActive = value === size;
        return (
          <ThemedPressable
            key={size}
            accessibilityRole="radio"
            accessibilityState={{ checked: isActive }}
            accessibilityLabel={t('build.setSizeA11y', { size })}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(size);
            }}
            style={{
              paddingHorizontal: 16,
              minHeight: 38,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 9999,
              backgroundColor: isActive ? colors.primary : colors.surface,
              borderWidth: 1,
              borderColor: isActive ? colors.primary : colors.border,
            }}
          >
            <Text
              style={{
                fontSize: 14,
                fontWeight: '600',
                fontVariant: ['tabular-nums'],
                color: isActive ? colors.primaryText : colors.textSecondary,
              }}
            >
              {size}
            </Text>
          </ThemedPressable>
        );
      })}
    </View>
  );
}
