import { View } from 'react-native';
import { useTheme } from '@/lib/theme';

export function DrawCardSkeleton() {
  const { colors } = useTheme();

  return (
    <View
      testID="draw-card-skeleton"
      style={{
        backgroundColor: colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 16,
        marginBottom: 10,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
        <View style={{ width: 80, height: 14, borderRadius: 4, backgroundColor: colors.skeleton }} />
        <View style={{ width: 90, height: 14, borderRadius: 4, backgroundColor: colors.skeleton }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[1, 2, 3, 4, 5, 6, 7].map((i) => (
          <View
            key={i}
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: colors.skeleton,
              marginStart: i === 7 ? 8 : 0,
            }}
          />
        ))}
      </View>
    </View>
  );
}
