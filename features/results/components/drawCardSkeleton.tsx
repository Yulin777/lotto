import { View, useColorScheme } from 'react-native';
import { C } from '@/constants/Colors';

export function DrawCardSkeleton() {
  const isDark = useColorScheme() === 'dark';
  const shimmer = isDark ? '#2D2D3A' : '#E5E7EB';

  return (
    <View
      testID="draw-card-skeleton"
      style={{
        backgroundColor: isDark ? C.surfaceDark : C.surface,
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        ...(isDark ? { borderWidth: 1, borderColor: C.borderDark } : {}),
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
        <View style={{ width: 60, height: 16, borderRadius: 4, backgroundColor: shimmer }} />
        <View style={{ width: 90, height: 14, borderRadius: 4, backgroundColor: shimmer }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <View key={i} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: shimmer }} />
        ))}
        <View style={{ width: 8 }} />
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: shimmer }} />
      </View>
      <View style={{ width: 100, height: 13, borderRadius: 4, backgroundColor: shimmer, marginTop: 10 }} />
    </View>
  );
}
