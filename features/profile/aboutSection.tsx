import { View, Text, Pressable, Linking, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { icons } from '@/design-system';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';
import { ThemedPressable } from '@/components/themedPressable';
import { PRIVACY_POLICY_URL } from './legal';
import { buildStamp } from '@/lib/buildInfo';

/**
 * The bottom of Profile: a What's new row (#158) and the legal disclaimer
 * (#39). Extracted from profileScreen.tsx, which is at its file-size baseline.
 */
export function AboutSection() {
  const { colors } = useTheme();
  const { t, isRTL } = useTranslation();
  const router = useRouter();

  return (
    <View>
      <ThemedPressable
        onPress={() => router.push('/modal/whatsNew')}
        accessibilityRole="button"
        accessibilityLabel={t('profile.whatsNewA11y')}
        testID="profile-whats-new"
        style={[styles.whatsNewButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <icons.Sparkles size={17} color={colors.textSecondary} strokeWidth={1.8} />
          <Text style={{ fontSize: 15, fontWeight: '500', color: colors.text }}>
            {t('profile.whatsNew')}
          </Text>
        </View>
        <icons.ChevronRight
          size={17}
          color={colors.textMuted}
          strokeWidth={1.8}
          // Points the way the row reads: right in LTR, left in Hebrew and Arabic.
          style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
        />
      </ThemedPressable>

      {/* Legal disclaimer (#39): neutral; deliberately no "past draws don't affect odds" sentence. */}
      <View
        testID="profile-disclaimer"
        style={[styles.disclaimer, { backgroundColor: colors.surfaceSecondary, borderColor: colors.border }]}
      >
        <Text
          style={{
            fontSize: 12,
            lineHeight: 18,
            color: colors.textMuted,
            textAlign: 'center',
          }}
          accessibilityLabel={t('profile.disclaimerA11y')}
        >
          {t('profile.disclaimer')}
        </Text>
        <Pressable
          onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}
          accessibilityRole="link"
          accessibilityLabel={t('profile.privacyPolicy')}
          hitSlop={8}
        >
          <Text style={{ fontSize: 12, lineHeight: 18, color: colors.textSecondary, textDecorationLine: 'underline' }}>
            {t('profile.privacyPolicy')}
          </Text>
        </Pressable>
      </View>

      <Text
        testID="profile-build"
        style={[styles.buildStamp, { color: colors.textMuted }]}
      >
{t('whatsNew.build')}{' '}
        <Text style={styles.buildStampValue}>{buildStamp()}</Text>
      </Text>
    </View>
  );
}

// Static layout lives here; only the theme colours stay inline (#106, #175).
const styles = StyleSheet.create({
  whatsNewButton: {
    marginTop: 24,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  buildStamp: { fontSize: 12, textAlign: 'center', marginTop: 16 },
  buildStampValue: { writingDirection: 'ltr' },
  disclaimer: {
    marginTop: 24,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    alignItems: 'center',
    gap: 8,
  },
});
