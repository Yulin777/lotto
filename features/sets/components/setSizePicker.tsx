import { View, Pressable, Text } from 'react-native';

const SET_SIZES = [6, 8, 10, 12] as const;
type ValidSetSize = (typeof SET_SIZES)[number];

interface SetSizePickerProps {
  value: ValidSetSize;
  onChange: (size: ValidSetSize) => void;
}

export function SetSizePicker({ value, onChange }: SetSizePickerProps) {
  return (
    <View accessibilityRole="radiogroup" className="flex-row gap-2 px-screenPadding">
      {SET_SIZES.map((size) => {
        const isActive = value === size;
        return (
          <Pressable
            key={size}
            accessibilityRole="radio"
            accessibilityState={{ checked: isActive }}
            accessibilityLabel={`Set size ${size}`}
            onPress={() => onChange(size)}
            className={`px-4 py-2 items-center justify-center rounded-full ${
              isActive
                ? 'bg-primary dark:bg-primary-dark'
                : 'bg-surface dark:bg-surface-dark border border-border dark:border-border-dark'
            }`}
            style={{ minHeight: 44 }}
          >
            <Text
              className={`text-body font-semibold ${
                isActive ? 'text-white' : 'text-text dark:text-text-dark'
              }`}
            >
              {size}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
