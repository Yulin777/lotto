import { Pressable, Text } from 'react-native';

interface ClearButtonProps {
  onClear: () => void;
  disabled: boolean;
}

export function ClearButton({ onClear, disabled }: ClearButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Clear selections"
      onPress={onClear}
      disabled={disabled}
      className={`px-3 py-1.5 rounded-md border ${
        disabled
          ? 'border-border dark:border-border-dark opacity-40'
          : 'border-border dark:border-border-dark bg-surface dark:bg-surface-dark'
      }`}
      style={{ minHeight: 44 }}
    >
      <Text
        className={`text-caption font-medium ${
          disabled
            ? 'text-textMuted dark:text-textMuted-dark'
            : 'text-textSecondary dark:text-textSecondary-dark'
        }`}
      >
        Clear
      </Text>
    </Pressable>
  );
}
