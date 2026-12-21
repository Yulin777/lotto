import { View, Text, Pressable, Alert, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Crown, Sparkles, BarChart3, Star, X } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

const BENEFITS = [
  { icon: Sparkles, label: 'Unlimited sets', detail: 'Free: 10' },
  { icon: Crown, label: 'Unlimited Guru Picks', detail: 'Free: 3/week' },
  { icon: BarChart3, label: 'Full analytics history' },
  { icon: Star, label: 'Priority support' },
];

function handlePurchase() {
  Alert.alert('Coming Soon', 'Coming soon — IAP integration requires store setup');
}

function handleRestore() {
  Alert.alert('Restore Purchase', 'No previous purchases found');
}

export default function UpgradeModal() {
  const { colors } = useTheme();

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
          accessibilityLabel="Close"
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
          Upgrade to Pro
        </Text>

        <Text
          style={{
            color: colors.textSecondary,
            fontSize: 15,
            textAlign: 'center',
            marginBottom: 28,
          }}
        >
          Unlock the full power of Lotto Guru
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
          {BENEFITS.map(({ icon: Icon, label, detail }) => (
            <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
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
                  {label}
                </Text>
                {detail && (
                  <Text style={{ color: colors.textMuted, fontSize: 12.5, marginTop: 1 }}>
                    {detail}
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
          accessibilityLabel="Start 7-Day Free Trial"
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
            Start 7-Day Free Trial
          </Text>
        </ThemedPressable>

        {/* Secondary plan buttons */}
        <View style={{ flexDirection: 'row', gap: 10, width: '100%', marginBottom: 20 }}>
          <ThemedPressable
            onPress={handlePurchase}
            accessibilityRole="button"
            accessibilityLabel="Monthly plan at 9.90 shekels"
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
              Monthly {'₪'}9.90
            </Text>
          </ThemedPressable>

          <ThemedPressable
            onPress={handlePurchase}
            accessibilityRole="button"
            accessibilityLabel="Yearly plan at 89.90 shekels"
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
              Yearly {'₪'}89.90
            </Text>
          </ThemedPressable>
        </View>

        <Pressable
          onPress={handleRestore}
          accessibilityRole="button"
          accessibilityLabel="Restore Purchase"
          style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ color: colors.textSecondary, fontSize: 13.5 }}>Restore Purchase</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
