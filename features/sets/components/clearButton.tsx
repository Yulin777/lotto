import { Pressable, Text } from 'react-native';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

interface ClearButtonProps {
  onClear: () => void;
  disabled: boolean;
}

export function ClearButton({ onClear, disabled }: ClearButtonProps) {
  const { colors } = useTheme();

  return (
    <ThemedPressable
      accessibilityRole="button"
      accessibilityLabel="Clear selections"
      onPress={onClear}
      disabled={disabled}
      style={{
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: disabled ? 'transparent' : colors.surface,
        opacity: disabled ? 0.4 : 1,
        minHeight: 34,
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          fontSize: 12,
          fontWeight: '500',
          color: disabled ? colors.textMuted : colors.textSecondary,
        }}
      >
        Clear
      </Text>
    </ThemedPressable>
  );
}
