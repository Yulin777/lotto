import React from 'react';
import { Pressable, View } from 'react-native';

interface FilterToggleProps {
  value: boolean;
  onToggle: (enabled: boolean) => void;
  label: string;
}

const TRACK_WIDTH = 52;
const TRACK_HEIGHT = 30;
const THUMB_SIZE = 24;
const THUMB_MARGIN = 3;

export function FilterToggle({ value, onToggle, label }: FilterToggleProps) {
  return (
    <Pressable
      onPress={() => onToggle(!value)}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value ? 'on' : 'off'}`}
      accessibilityState={{ checked: value }}
      style={{
        minWidth: 44,
        minHeight: 44,
        justifyContent: 'center',
        alignItems: 'flex-start',
      }}
    >
      <View
        style={{
          width: TRACK_WIDTH,
          height: TRACK_HEIGHT,
          borderRadius: TRACK_HEIGHT / 2,
          backgroundColor: value ? '#7C3AED' : '#3A3A4A',
          justifyContent: 'center',
          paddingHorizontal: THUMB_MARGIN,
        }}
      >
        <View
          style={{
            width: THUMB_SIZE,
            height: THUMB_SIZE,
            borderRadius: THUMB_SIZE / 2,
            backgroundColor: 'white',
            transform: [{ translateX: value ? TRACK_WIDTH - THUMB_SIZE - THUMB_MARGIN * 2 : 0 }],
          }}
        />
      </View>
    </Pressable>
  );
}
