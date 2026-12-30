import { View, Text } from 'react-native';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

interface LoadErrorRetryProps {
  onRetry: () => void;
  /** True while a retry is running; disables the button. */
  retrying?: boolean;
}

/**
 * Shown when loading data failed and there is nothing cached to show instead,
 * so a failed fetch is not mistaken for "no data" (#41).
 */
export function LoadErrorRetry({ onRetry, retrying = false }: LoadErrorRetryProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View
      testID="load-error-retry"
      accessibilityRole="alert"
      style={{ alignItems: 'center', paddingVertical: 32, gap: 14 }}
    >
      <Text style={{ fontSize: 15, color: colors.textSecondary, textAlign: 'center' }}>
        {t('common.loadFailed')}
      </Text>
      <ThemedPressable
        onPress={onRetry}
        disabled={retrying}
        accessibilityRole="button"
        accessibilityLabel={t('common.retry')}
        accessibilityState={{ disabled: retrying }}
        style={{
          minHeight: 40,
          paddingHorizontal: 22,
          borderRadius: 10,
          backgroundColor: colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: retrying ? 0.6 : 1,
        }}
      >
        <Text style={{ color: colors.primaryText, fontWeight: '600', fontSize: 14 }}>
          {t('common.retry')}
        </Text>
      </ThemedPressable>
    </View>
  );
}
