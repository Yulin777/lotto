import { View, Text, Pressable, Alert, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Crown, Zap, BarChart3, Star, X } from 'lucide-react-native';

const BENEFITS = [
  { icon: Zap, label: 'Unlimited sets', detail: 'Free: 10' },
  { icon: Crown, label: 'Unlimited Guru Picks', detail: 'Free: 3/week' },
  { icon: BarChart3, label: 'Full analytics history' },
  { icon: Star, label: 'Priority support' },
];

function handlePurchase() {
  Alert.alert(
    'Coming Soon',
    'Coming soon \u2014 IAP integration requires store setup',
  );
}

function handleRestore() {
  Alert.alert('Restore Purchase', 'No previous purchases found');
}

export default function UpgradeModal() {
  return (
    <SafeAreaView style={{ backgroundColor: '#08080E', flex: 1 }}>
      {/* Header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingHorizontal: 16,
          paddingVertical: 12,
        }}
      >
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={{
            width: 44,
            height: 44,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={24} color="#9CA3AF" />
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
        {/* Crown icon */}
        <View
          style={{
            width: 72,
            height: 72,
            borderRadius: 36,
            backgroundColor: '#7C3AED20',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16,
          }}
        >
          <Crown size={36} color="#7C3AED" />
        </View>

        {/* Title */}
        <Text
          style={{
            color: '#F0F0F5',
            fontSize: 26,
            fontWeight: '800',
            textAlign: 'center',
            marginBottom: 8,
          }}
        >
          Upgrade to Pro
        </Text>

        <Text
          style={{
            color: '#9CA3AF',
            fontSize: 15,
            textAlign: 'center',
            marginBottom: 32,
          }}
        >
          Unlock the full power of Lotto Guru
        </Text>

        {/* Benefits list */}
        <View style={{ width: '100%', gap: 16, marginBottom: 40 }}>
          {BENEFITS.map(({ icon: Icon, label, detail }) => (
            <View
              key={label}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  backgroundColor: '#1C1C24',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon size={20} color="#7C3AED" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#F0F0F5', fontSize: 15, fontWeight: '600' }}>
                  {label}
                </Text>
                {detail && (
                  <Text style={{ color: '#6B7280', fontSize: 13, marginTop: 2 }}>
                    {detail}
                  </Text>
                )}
              </View>
            </View>
          ))}
        </View>

        {/* Primary CTA: Free Trial */}
        <Pressable
          onPress={handlePurchase}
          accessibilityRole="button"
          accessibilityLabel="Start 7-Day Free Trial"
          style={{
            width: '100%',
            minHeight: 52,
            borderRadius: 9999,
            backgroundColor: '#7C3AED',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 12,
          }}
        >
          <Text style={{ color: 'white', fontWeight: '700', fontSize: 17 }}>
            Start 7-Day Free Trial
          </Text>
        </Pressable>

        {/* Secondary plan buttons */}
        <View
          style={{
            flexDirection: 'row',
            gap: 10,
            width: '100%',
            marginBottom: 24,
          }}
        >
          <Pressable
            onPress={handlePurchase}
            accessibilityRole="button"
            accessibilityLabel="Monthly plan at 9.90 shekels"
            style={{
              flex: 1,
              minHeight: 48,
              borderRadius: 9999,
              borderWidth: 1.5,
              borderColor: '#7C3AED',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#7C3AED', fontWeight: '600', fontSize: 15 }}>
              Monthly {'\u20AA'}9.90
            </Text>
          </Pressable>

          <Pressable
            onPress={handlePurchase}
            accessibilityRole="button"
            accessibilityLabel="Yearly plan at 89.90 shekels"
            style={{
              flex: 1,
              minHeight: 48,
              borderRadius: 9999,
              borderWidth: 1.5,
              borderColor: '#7C3AED',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#7C3AED', fontWeight: '600', fontSize: 15 }}>
              Yearly {'\u20AA'}89.90
            </Text>
          </Pressable>
        </View>

        {/* Restore Purchase */}
        <Pressable
          onPress={handleRestore}
          accessibilityRole="button"
          accessibilityLabel="Restore Purchase"
          style={{
            minHeight: 44,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#6B7280', fontSize: 14 }}>
            Restore Purchase
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
