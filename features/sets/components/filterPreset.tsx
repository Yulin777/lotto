import React from 'react';
import { View, Pressable, Text } from 'react-native';

interface FilterPresetProps {
  value: string | null;
  onSelect: (value: string | null) => void;
  options: { value: string; label: string }[];
  label: string;
}

export function FilterPreset({ value, onSelect, options, label }: FilterPresetProps) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}
    >
      {options.map((option) => {
        const isActive = value === option.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityLabel={`${option.label}, ${isActive ? 'selected' : 'not selected'}`}
            accessibilityState={{ selected: isActive }}
            onPress={() => onSelect(isActive ? null : option.value)}
            style={{
              minHeight: 44,
              paddingHorizontal: 16,
              paddingVertical: 8,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 9999,
              backgroundColor: isActive ? '#7C3AED' : '#1C1C24',
              borderWidth: 1,
              borderColor: isActive ? '#7C3AED' : '#2D2D3A',
            }}
          >
            <Text
              style={{
                color: isActive ? 'white' : '#9CA3AF',
                fontSize: 14,
                fontWeight: '600',
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
