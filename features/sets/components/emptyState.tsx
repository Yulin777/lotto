import { View, Text, Pressable } from 'react-native';
import { Bookmark } from 'lucide-react-native';
import { useRouter } from 'expo-router';

export function EmptyState() {
  const router = useRouter();

  return (
    <View className="flex-1 items-center justify-center p-screenPadding">
      <Bookmark size={48} color="#9CA3AF" />
      <Text className="text-heading text-text dark:text-text-dark mt-4">
        No Sets Yet
      </Text>
      <Text className="text-body text-textSecondary dark:text-textSecondary-dark mt-2 text-center">
        Tap Quick Pick to generate your first set
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.navigate('/(tabs)')}
        className="bg-primary dark:bg-primary-dark rounded-full px-6 py-3 mt-6"
        style={{ minHeight: 48 }}
      >
        <Text className="text-body font-semibold text-white">Go to Build</Text>
      </Pressable>
    </View>
  );
}
