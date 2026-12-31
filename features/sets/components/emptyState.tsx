import { View, Text, Pressable } from 'react-native';
import { Bookmark } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

export function EmptyState() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: colors.surfaceSecondary,
          borderWidth: 1,
          borderColor: colors.border,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Bookmark size={24} color={colors.textMuted} strokeWidth={1.6} />
      </View>
      <Text
        style={{
          fontSize: 19,
          fontWeight: '600',
          color: colors.text,
          marginTop: 16,
          letterSpacing: -0.3,
        }}
      >
        {t('mySets.emptyTitle')}
      </Text>
      <Text
        style={{
          fontSize: 14,
          color: colors.textSecondary,
          marginTop: 6,
          textAlign: 'center',
          lineHeight: 20,
        }}
      >
        {t('mySets.emptyBody')}
      </Text>
      <ThemedPressable
        accessibilityLabel={t('mySets.goToBuild')}
        accessibilityRole="button"
        onPress={() => router.navigate('/(tabs)')}
        style={{
          backgroundColor: colors.primary,
          borderRadius: 12,
          paddingHorizontal: 22,
          paddingVertical: 12,
          marginTop: 22,
          minHeight: 44,
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 15, fontWeight: '600', color: colors.primaryText }}>
          {t('mySets.goToBuild')}
        </Text>
      </ThemedPressable>
    </View>
  );
}
