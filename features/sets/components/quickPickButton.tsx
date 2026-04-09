import { Pressable, Text } from 'react-native';
import { Dices } from 'lucide-react-native';

interface QuickPickButtonProps {
  onQuickPick: () => void;
  disabled?: boolean;
}

export function QuickPickButton({ onQuickPick, disabled }: QuickPickButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Quick Pick — generate random numbers"
      accessibilityState={{ disabled: !!disabled }}
      onPress={onQuickPick}
      disabled={disabled}
      className="bg-primary dark:bg-primary-dark rounded-full px-6 py-3 flex-row items-center justify-center"
      style={{ minHeight: 48, opacity: disabled ? 0.5 : 1 }}
    >
      <Dices size={20} color="white" style={{ marginEnd: 8 }} />
      <Text className="text-body font-semibold text-white">Quick Pick</Text>
    </Pressable>
  );
}
