import { Link, Stack } from 'expo-router';
import { View, Text } from 'react-native';
import { useTheme } from '@/lib/theme';

export default function NotFoundScreen() {
  const { colors } = useTheme();

  return (
    <>
      <Stack.Screen options={{ title: 'Oops!' }} />
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
          backgroundColor: colors.bg,
        }}
      >
        <Text style={{ fontSize: 20, fontWeight: '600', color: colors.text }}>
          This screen doesn't exist.
        </Text>

        <Link href="/" style={{ marginTop: 16, paddingVertical: 12 }}>
          <Text style={{ fontSize: 15, fontWeight: '500', color: colors.accent }}>
            Go to home screen
          </Text>
        </Link>
      </View>
    </>
  );
}
