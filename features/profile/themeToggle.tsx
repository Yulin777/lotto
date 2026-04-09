import { View, Pressable, Text } from 'react-native';
import { useUIStore, type ColorScheme } from '@/features/ui/uiStore';

const options: { label: string; value: ColorScheme }[] = [
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
  { label: 'System', value: 'system' },
];

export function ThemeToggle() {
  const { colorScheme, setColorScheme } = useUIStore();

  return (
    <View accessibilityRole="radiogroup" className="flex-row rounded-md overflow-hidden border border-border dark:border-border-dark">
      {options.map((opt) => {
        const isActive = colorScheme === opt.value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: isActive }}
            accessibilityLabel={opt.label}
            onPress={() => setColorScheme(opt.value)}
            className={`flex-1 items-center justify-center py-2 ${
              isActive
                ? 'bg-primary dark:bg-primary-dark'
                : 'bg-surface dark:bg-surface-dark'
            }`}
            style={{ minHeight: 44 }}
          >
            <Text
              className={`text-bodySmall font-semibold ${
                isActive ? 'text-white' : 'text-text dark:text-text-dark'
              }`}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
