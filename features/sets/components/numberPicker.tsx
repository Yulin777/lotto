import { useTranslation } from '@/lib/i18n';
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTheme } from '@/lib/theme';
import { LOTTO_MAX } from '@/lib/gameConstants';

interface NumberPickerProps {
  selected: number[];
  onChange: (numbers: number[]) => void;
  max?: number;
  disabled?: number[];
  maxSelectable?: number;
}

export function NumberPicker({
  selected,
  onChange,
  max = LOTTO_MAX,
  disabled = [],
  maxSelectable,
}: NumberPickerProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const disabledSet = new Set(disabled);

  const toggle = (n: number) => {
    if (disabledSet.has(n)) return;
    if (selected.includes(n)) {
      onChange(selected.filter((x) => x !== n));
    } else {
      if (maxSelectable && selected.length >= maxSelectable) return;
      onChange([...selected, n].sort((a, b) => a - b));
    }
  };

  return (
    <View style={{ flexDirection: 'row', direction: 'ltr', flexWrap: 'wrap', gap: 5 }}>
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => {
        const isSelected = selected.includes(n);
        const isDisabled = disabledSet.has(n);
        return (
          <Pressable
            key={n}
            onPress={() => toggle(n)}
            accessibilityRole="button"
            accessibilityLabel={isSelected ? t('build.numberSelectedA11y', { number: n }) : t('build.numberNotSelectedA11y', { number: n })}
            accessibilityState={{ selected: isSelected, disabled: isDisabled }}
            disabled={isDisabled}
            style={{
              width: 31,
              height: 31,
              borderRadius: 8,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isSelected ? colors.primary : colors.surfaceSecondary,
              borderWidth: 1,
              borderColor: isSelected ? colors.primary : colors.border,
              opacity: isDisabled ? 0.3 : 1,
            }}
          >
            <Text
              style={{
                color: isSelected ? colors.primaryText : colors.textSecondary,
                fontSize: 12,
                fontWeight: isSelected ? '600' : '500',
                fontVariant: ['tabular-nums'],
              }}
            >
              {n}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
