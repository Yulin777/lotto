import { View, Text, Pressable, ScrollView } from 'react-native';
import { showAlert } from '@/lib/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Crown, Sparkles, BarChart3, Star, X } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import { useTranslation, translate, type TranslationKey } from '@/lib/i18n';
import { ThemedPressable } from '@/components/themedPressable';

const BENEFITS: { icon: typeof Sparkles; labelKey: TranslationKey; detailKey?: TranslationKey }[] = [
  { icon: Sparkles, labelKey: 'upgrade.unlimitedSets', detailKey: 'upgrade.free10' },
  { icon: Crown, labelKey: 'upgrade.unlimitedGuru', detailKey: 'upgrade.free3week' },
  { icon: BarChart3, labelKey: 'upgrade.fullHistory' },
  { icon: Star, labelKey: 'upgrade.prioritySupport' },
];

function handlePurchase() {
  showAlert(translate('upgrade.comingSoon'), translate('upgrade.comingSoonBody'));
}

function handleRestore() {
  showAlert(translate('upgrade.restore'), translate('upgrade.noPurchases'));
}

export default function UpgradeModal() {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <SafeAreaView style={{ backgroundColor: colors.bg, flex: 1 }}>
      {/* Header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingHorizontal: 16,
          paddingVertical: 10,
        }}
      >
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

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingBottom: 48,
          alignItems: 'center',
        }}
      >
        <View
          style={{
            width: 60,
            height: 60,
            borderRadius: 30,
            backgroundColor: colors.accentSubtle,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16,
          }}
        >
          <Crown size={28} color={colors.accent} />
        </View>

        <Text
          style={{
            color: colors.text,
            fontSize: 26,
            fontWeight: '600',
            letterSpacing: -0.5,
            textAlign: 'center',
            marginBottom: 6,
          }}
        >
          {t('upgrade.title')}
        </Text>

        <Text
          style={{
            color: colors.textSecondary,
            fontSize: 15,
            textAlign: 'center',
            marginBottom: 28,
          }}
        >
          {t('upgrade.subtitle')}
        </Text>

        {/* Benefits card */}
        <View
          style={{
            width: '100%',
            borderRadius: 16,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 16,
            gap: 16,
            marginBottom: 28,
          }}
        >
          {BENEFITS.map(({ icon: Icon, labelKey, detailKey }) => (
            <View key={labelKey} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  backgroundColor: colors.surfaceSecondary,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon size={18} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 15, fontWeight: '500' }}>
                  {t(labelKey)}
                </Text>
                {detailKey && (
                  <Text style={{ color: colors.textMuted, fontSize: 12.5, marginTop: 1 }}>
                    {t(detailKey)}
                  </Text>
                )}
              </View>
            </View>
          ))}
        </View>

        {/* Primary CTA */}
        <ThemedPressable
          onPress={handlePurchase}
          accessibilityRole="button"
          accessibilityLabel={t('upgrade.trial')}
          style={{
            width: '100%',
            minHeight: 50,
            borderRadius: 12,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 12,
          }}
        >
          <Text style={{ color: colors.primaryText, fontWeight: '600', fontSize: 15.5 }}>
            {t('upgrade.trial')}
          </Text>
        </ThemedPressable>

        {/* Secondary plan buttons */}
        <View style={{ flexDirection: 'row', gap: 10, width: '100%', marginBottom: 20 }}>
          <ThemedPressable
            onPress={handlePurchase}
            accessibilityRole="button"
            accessibilityLabel={t('upgrade.monthlyA11y', { price: '9.90' })}
            style={{
              flex: 1,
              minHeight: 46,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.borderStrong,
              backgroundColor: colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14, fontVariant: ['tabular-nums'] }}>
              {t('upgrade.monthly', { price: '9.90' })}
            </Text>
          </ThemedPressable>

          <ThemedPressable
            onPress={handlePurchase}
            accessibilityRole="button"
            accessibilityLabel={t('upgrade.yearlyA11y', { price: '89.90' })}
            style={{
              flex: 1,
              minHeight: 46,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.borderStrong,
              backgroundColor: colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14, fontVariant: ['tabular-nums'] }}>
              {t('upgrade.yearly', { price: '89.90' })}
            </Text>
          </ThemedPressable>
        </View>

        <Pressable
          onPress={handleRestore}
          accessibilityRole="button"
          accessibilityLabel={t('upgrade.restore')}
          style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ color: colors.textSecondary, fontSize: 13.5 }}>{t('upgrade.restore')}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
