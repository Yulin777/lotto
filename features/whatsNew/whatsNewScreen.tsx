import { ScrollView, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import { useTranslation, type TranslationKey } from '@/lib/i18n';
import { useUIStore } from '@/features/ui/uiStore';
import { groupsInLanguage, latestRelease } from './whatsNew';

const CATEGORY_LABEL: Record<string, TranslationKey> = {
  new: 'whatsNew.category.new',
  improved: 'whatsNew.category.improved',
  fixed: 'whatsNew.category.fixed',
  security: 'whatsNew.category.security',
};

/** Release notes for the newest version, read from CHANGELOG.md (#158). */
export function WhatsNewScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const language = useUIStore((s) => s.language);
  const release = latestRelease();
  const groups = groupsInLanguage(release, language);

  return (
    <SafeAreaView style={{ backgroundColor: colors.bg, flex: 1 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 16,
          paddingVertical: 10,
        }}
      >
        <Text style={{ fontSize: 18, fontWeight: '600', color: colors.text }}>
          {t('whatsNew.title')}
        </Text>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: colors.surfaceSecondary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={18} color={colors.textSecondary} />
        </Pressable>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}>
        {release ? (
          <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 4 }}>
            {t('whatsNew.version', { date: release.date })}
          </Text>
        ) : null}
        {groups.length === 0 ? (
          <Text style={{ fontSize: 15, color: colors.textSecondary, marginTop: 12 }}>
            {t('whatsNew.empty')}
          </Text>
        ) : (
          groups.map((group) => (
            <View key={group.category} testID={`whatsNew-${group.category}`} style={{ marginTop: 20 }}>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  letterSpacing: 0.6,
                  textTransform: 'uppercase',
                  color: colors.textMuted,
                  marginBottom: 8,
                }}
              >
                {t(CATEGORY_LABEL[group.category])}
              </Text>
              <View
                style={{
                  borderRadius: 16,
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  gap: 10,
                }}
              >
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
