import { View, Text, StyleSheet } from 'react-native';
import { CircleAlert } from 'lucide-react-native';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

/**
 * A thin bar that says the screen is showing older data than it would like (#159).
 *
 * Ivan's trade-off call: blocking with an error is worse than showing what we have with
 * a one-line explanation. It sits above the content, never over it, and disappears on
 * its own when the next fetch succeeds.
 *
 * It reports a *failed refresh*, not a missing connection: `isStale` is true for a 500 or
 * an expired session as much as for a dead network, and nothing here checks connectivity.
 * The wording says so. Once NetInfo is wired to react-query's online manager the offline
 * case can say "you are offline" truthfully, but until then that would be a claim the
 * screen cannot back up.
 *
 * Nothing schedules the retry here: `useDraws` polls while the query is in error, because
 * react-query's reconnect refetch needs an online manager this app does not wire.
 */
export function StaleResultsBanner() {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View
      testID="stale-results-banner"
      accessibilityRole="alert"
      style={[styles.bar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
    >
      <CircleAlert size={13} color={colors.textSecondary} />
      <Text style={[styles.text, { color: colors.textSecondary }]}>
        {t('common.staleResultsBanner')}
      </Text>
    </View>
  );
}

// Static layout lives here; only colours are inline, because they come from the theme.
const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 6, borderBottomWidth: 1 },
  text: { fontSize: 12, flex: 1 },
});
