import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

interface LoadErrorRetryProps {
  onRetry: () => void;
  /** True while a retry is running; disables the button. */
  retrying?: boolean;
  /** Optional message override, e.g. for one failed card. */
  message?: string;
}

/**
 * Shown when loading data failed and there is nothing cached to show instead,
 * so a failed fetch is not mistaken for "no data" (#41).
 */
export function LoadErrorRetry({ onRetry, retrying = false, message }: LoadErrorRetryProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <View testID="load-error-retry" style={styles.container}>
      {/* The alert role sits on the message only, not around the button. */}
      <Text
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[styles.message, { color: colors.textSecondary }]}
      >
        {message ?? t('common.loadFailed')}
      </Text>
      <ThemedPressable
        onPress={onRetry}
        disabled={retrying}
        accessibilityRole="button"
        accessibilityLabel={retrying ? t('common.retrying') : t('common.retry')}
        accessibilityState={{ disabled: retrying, busy: retrying }}
        style={[
          styles.button,
          { backgroundColor: colors.primary, opacity: retrying ? 0.6 : 1 },
        ]}
      >
        {retrying ? (
          <ActivityIndicator color={colors.primaryText} />
        ) : (
          <Text style={[styles.buttonLabel, { color: colors.primaryText }]}>{t('common.retry')}</Text>
        )}
      </ThemedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: 32, gap: 14 },
  message: { fontSize: 15, textAlign: 'center' },
  button: {
    minHeight: 44,
    minWidth: 120,
    paddingHorizontal: 22,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: { fontWeight: '600', fontSize: 14 },
});
