import { useTranslation } from '@/lib/i18n';
import { Pressable, Text } from 'react-native';
import { Sparkles } from 'lucide-react-native';
import { router } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

export function GuruPickButton() {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <ThemedPressable
      onPress={() => router.push('/modal/guruPick')}
      accessibilityRole="button"
      accessibilityLabel={t('build.guruPickA11y')}
      style={{
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.borderStrong,
        borderRadius: 12,
        paddingHorizontal: 18,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        minHeight: 46,
      }}
    >
      <Sparkles size={16} color={colors.accent} strokeWidth={2} />
      <Text style={{ color: colors.text, fontWeight: '600', fontSize: 15 }}>
        {t('common.guruPick')}
      </Text>
    </ThemedPressable>
  );
}
