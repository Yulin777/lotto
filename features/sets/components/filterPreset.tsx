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
      style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}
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
              minHeight: 32,
              paddingHorizontal: 14,
              paddingVertical: 5,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 6,
              backgroundColor: isActive ? '#7C3AED' : 'transparent',
              borderWidth: 1,
              borderColor: isActive ? '#7C3AED' : '#3A3A4A',
            }}
          >
            <Text
              style={{
                color: isActive ? 'white' : '#8B8B9A',
                fontSize: 12,
                fontWeight: '500',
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
