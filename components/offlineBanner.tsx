import { View, Text, StyleSheet } from 'react-native';
import { WifiOff } from 'lucide-react-native';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

/**
 * A thin bar that says the screen is showing older data than it would like (#159).
 *
 * Ivan's trade-off call: blocking with an error is worse than showing what we have with
 * a one-line explanation. It sits above the content, never over it, and disappears on
 * its own when the next fetch succeeds: react-query refetches on reconnect and on focus,
 * so there is no dismiss button and nothing to schedule.
 */
export function OfflineBanner() {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View
      testID="offline-banner"
      accessibilityRole="alert"
      style={[styles.bar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
    >
      <WifiOff size={13} color={colors.textSecondary} />
      <Text style={[styles.text, { color: colors.textSecondary }]}>
        {t('common.offlineBanner')}
      </Text>
    </View>
  );
}

// Static layout lives here; only colours are inline, because they come from the theme.
const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 6, borderBottomWidth: 1 },
  text: { fontSize: 12, flex: 1 },
});
