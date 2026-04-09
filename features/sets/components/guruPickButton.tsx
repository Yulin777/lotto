import { Pressable, Text } from 'react-native';
import { router } from 'expo-router';

export function GuruPickButton() {
  return (
    <Pressable
      onPress={() => router.push('/modal/guruPick')}
      accessibilityRole="button"
      accessibilityLabel="Open Guru Pick smart filters"
      style={{
        borderWidth: 1.5,
        borderColor: '#7C3AED',
        borderRadius: 9999,
        paddingHorizontal: 24,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 48,
      }}
    >
      <Text style={{ color: '#7C3AED', fontWeight: '600', fontSize: 16 }}>
        Guru Pick
      </Text>
    </Pressable>
  );
}
