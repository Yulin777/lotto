import { View, Text, StyleSheet } from 'react-native';
import { icons } from '@/design-system';
import { useTranslation } from '@/lib/i18n';
import { useIsOnline } from '@/lib/connectivity';
import { useTheme } from '@/lib/theme';

/**
 * A thin bar that says the screen is showing older data than it would like (#159).
 *
 * Ivan's trade-off call: blocking with an error is worse than showing what we have with
 * a one-line explanation. It sits above the content, never over it, and disappears on
 * its own when the next fetch succeeds.
 *
 * Two wordings, because the two cases are different promises. `isStale` is true for a 500
 * or an expired session as much as for a dead network, so the default says the refresh
 * failed. Now that onlineManager is wired to NetInfo (#254), a device that reports itself
 * offline gets the offline sentence instead, which is a claim the screen can back up.
 *
 * Nothing schedules the retry here: react-query refetches on reconnect and on focus.
 */
export function StaleResultsBanner() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const online = useIsOnline();

  return (
    <View
      testID="stale-results-banner"
      accessibilityRole="alert"
      style={[styles.bar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
    >
      <icons.CircleAlert size={13} color={colors.textSecondary} />
      <Text style={[styles.text, { color: colors.textSecondary }]}>
        {t(online ? 'common.staleResultsBanner' : 'common.staleResultsBannerOffline')}
      </Text>
    </View>
  );
}

// Static layout lives here; only colours are inline, because they come from the theme.
const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 6, borderBottomWidth: 1 },
  text: { fontSize: 12, flex: 1 },
});
