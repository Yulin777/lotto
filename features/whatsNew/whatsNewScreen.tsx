import { ScrollView, Text, View, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { icons } from '@/design-system';
import { useTheme } from '@/lib/theme';
import { useTranslation, type TranslationKey } from '@/lib/i18n';
import { useUIStore } from '@/features/ui/uiStore';
import { groupsInLanguage, latestRelease } from './whatsNew';
import { buildStamp } from '@/lib/buildInfo';

const CATEGORY_LABEL: Record<string, TranslationKey> = {
  new: 'whatsNew.category.new',
  improved: 'whatsNew.category.improved',
  fixed: 'whatsNew.category.fixed',
  security: 'whatsNew.category.security',
};

/** Release notes for the newest version, read from CHANGELOG.md (#158). */
export function WhatsNewScreen() {
  const { colors } = useTheme();
  const { t, isRTL } = useTranslation();
  const language = useUIStore((s) => s.language);
  const release = latestRelease();
  const groups = groupsInLanguage(release, language);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={styles.header}>
        <Text style={{ fontSize: 18, fontWeight: '600', color: colors.text }}>
          {t('whatsNew.title')}
        </Text>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          style={[styles.close, { backgroundColor: colors.surfaceSecondary }]}
        >
          <icons.X size={18} color={colors.textSecondary} />
        </Pressable>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}>
        {release ? (
          <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 4 }}>
            {t('whatsNew.version', { date: release.date })}
          </Text>
        ) : null}
        {/* Build stamp: which exact build this is (version · commit · date). */}
        <Text
          testID="whatsNew-build"
          style={[
            styles.buildStamp,
            { color: colors.textMuted, textAlign: isRTL ? 'right' : 'left' },
          ]}
        >
          {t('whatsNew.build')}{' '}
          <Text style={styles.buildStampValue}>{buildStamp()}</Text>
        </Text>
        {groups.length === 0 ? (
          <Text style={{ fontSize: 15, color: colors.textSecondary, marginTop: 12 }}>
            {t('whatsNew.empty')}
          </Text>
        ) : (
          groups.map((group) => (
            <View key={group.category} testID={`whatsNew-${group.category}`} style={{ marginTop: 20 }}>
              <Text style={[styles.groupLabel, { color: colors.textMuted }]}>
                {t(CATEGORY_LABEL[group.category])}
              </Text>
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                {group.lines.map((line, index) => (
                  <Text
                    key={index}
                    style={{ fontSize: 15, lineHeight: 22, color: colors.text }}
                  >
                    {'• '}
                    {line}
                  </Text>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// Static layout lives here; only the theme colours stay inline (#106, #175).
const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  groupLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  buildStamp: { fontSize: 13, marginBottom: 4 },
  buildStampValue: { writingDirection: 'ltr' },
  card: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12, gap: 10 },
});
