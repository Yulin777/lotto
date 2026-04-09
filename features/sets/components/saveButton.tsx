import { Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Save } from 'lucide-react-native';

interface SaveButtonProps {
  onSave: () => void;
  disabled?: boolean;
  isDrawDay?: boolean;
}

export function SaveButton({ onSave, disabled, isDrawDay }: SaveButtonProps) {
  const label = isDrawDay ? 'Lock In Before Draw' : 'Save';

  const content = (
    <>
      <Save size={20} color="white" style={{ marginEnd: 8 }} />
      <Text className="text-body font-semibold text-white">{label}</Text>
    </>
  );

  if (isDrawDay && !disabled) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: false }}
        onPress={onSave}
        style={{ minHeight: 48, marginHorizontal: 16 }}
      >
        <LinearGradient
          testID="save-button-gradient"
          colors={['#DC2626', '#F59E0B']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: 9999,
            paddingHorizontal: 24,
            paddingVertical: 12,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {content}
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onSave}
      disabled={disabled}
      className={`rounded-full px-6 py-3 flex-row items-center justify-center mx-screenPadding ${
        disabled
          ? 'bg-border dark:bg-border-dark'
          : 'bg-primary dark:bg-primary-dark'
      }`}
      style={{ minHeight: 48, opacity: disabled ? 0.5 : 1 }}
    >
      {content}
    </Pressable>
  );
}
