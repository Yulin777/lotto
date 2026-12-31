import { View, Text } from 'react-native';
import { CloudOff } from 'lucide-react-native';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

interface FetchErrorStateProps {
  onRetry: () => void;
  /** What failed, for the accessibility label: "draws", "stats". */
  what?: string;
}

/**
 * Shown when a fetch failed and there is nothing cached to fall back on (#41).
 * Before this, a failed fetch looked like "no results yet" and a stale cache
 * looked like current data, with no way to ask again.
 */
export function FetchErrorState({ onRetry, what }: FetchErrorStateProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={{ alignItems: 'center', paddingVertical: 28, gap: 10 }} testID="fetch-error-state">
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: colors.surfaceSecondary,
          borderWidth: 1,
          borderColor: colors.border,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CloudOff size={22} color={colors.textMuted} strokeWidth={1.6} />
      </View>
      <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text, textAlign: 'center' }}>
        {t('common.fetchErrorTitle')}
      </Text>
      <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center', maxWidth: 280 }}>
        {t('common.fetchErrorBody', { what: what ?? t('common.fetchErrorWhat') })}
      </Text>
      <ThemedPressable
        onPress={onRetry}
        accessibilityRole="button"
        accessibilityLabel={t('common.retry')}
        style={{
          marginTop: 4,
          minHeight: 44,
          paddingHorizontal: 18,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.borderStrong,
          backgroundColor: colors.surfaceSecondary,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>{t('common.retry')}</Text>
      </ThemedPressable>
    </View>
  );
}
