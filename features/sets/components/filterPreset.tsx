import React from 'react';
import { View, Pressable, Text } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

interface FilterPresetProps {
  value: string | null;
  onSelect: (value: string | null) => void;
  options: { value: string; label: string }[];
  label: string;
}

export function FilterPreset({ value, onSelect, options, label }: FilterPresetProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}
    >
      {options.map((option) => {
        const isActive = value === option.value;
        return (
          <ThemedPressable
            key={option.value}
            accessibilityRole="button"
            accessibilityLabel={isActive ? t('guru.optionSelectedA11y', { label: option.label }) : t('guru.optionNotSelectedA11y', { label: option.label })}
            accessibilityState={{ selected: isActive }}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onSelect(isActive ? null : option.value);
            }}
            style={{
              minHeight: 32,
              paddingHorizontal: 13,
              paddingVertical: 5,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 8,
              backgroundColor: isActive ? colors.primary : colors.surfaceSecondary,
              borderWidth: 1,
              borderColor: isActive ? colors.primary : colors.border,
            }}
          >
            <Text
              style={{
                color: isActive ? colors.primaryText : colors.textSecondary,
                fontSize: 12,
                fontWeight: isActive ? '600' : '500',
              }}
            >
              {option.label}
            </Text>
          </ThemedPressable>
        );
      })}
    </View>
  );
}
