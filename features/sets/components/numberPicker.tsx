import React from 'react';
import { View, Text, Pressable } from 'react-native';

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
  max = 37,
  disabled = [],
  maxSelectable,
}: NumberPickerProps) {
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
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => {
        const isSelected = selected.includes(n);
        const isDisabled = disabledSet.has(n);
        return (
          <Pressable
            key={n}
            onPress={() => toggle(n)}
            accessibilityRole="button"
            accessibilityLabel={`Number ${n}, ${isSelected ? 'selected' : 'not selected'}`}
            accessibilityState={{ selected: isSelected, disabled: isDisabled }}
            disabled={isDisabled}
            style={{
              width: 30,
              height: 30,
              borderRadius: 6,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isSelected ? '#7C3AED' : 'transparent',
              borderWidth: 1,
              borderColor: isSelected ? '#7C3AED' : isDisabled ? '#1C1C24' : '#3A3A4A',
              opacity: isDisabled ? 0.3 : 1,
            }}
          >
            <Text
              style={{
                color: isSelected ? 'white' : '#8B8B9A',
                fontSize: 11,
                fontWeight: '500',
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
