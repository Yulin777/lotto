import { useState } from 'react';
import { View, Text, Pressable, useColorScheme } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { C } from '@/constants/Colors';

const PRIZE_TIERS = [
  { tier: '6 + Strong', prize: 'Jackpot (varies)' },
  { tier: '6', prize: '~₪100,000' },
  { tier: '5 + Strong', prize: '~₪5,000' },
  { tier: '5', prize: '~₪200' },
  { tier: '4 + Strong', prize: '~₪200' },
  { tier: '4', prize: '~₪50' },
  { tier: '3 + Strong', prize: '~₪50' },
  { tier: '3', prize: '~₪10' },
] as const;

export function PrizeTierTable() {
  const isDark = useColorScheme() === 'dark';
  const [expanded, setExpanded] = useState(false);

  const iconColor = isDark ? '#9CA3AF' : C.textSecondary;
  const ChevronIcon = expanded ? ChevronUp : ChevronDown;

  return (
    <View
      style={{
        backgroundColor: isDark ? C.surfaceDark : C.surface,
        borderRadius: 16,
        marginTop: 8,
        marginBottom: 12,
        ...(isDark
          ? { borderWidth: 1, borderColor: C.borderDark }
          : {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.08,
              shadowRadius: 4,
              elevation: 2,
            }),
      }}
    >
      <Pressable
        testID="prize-tier-header"
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel="Prize tiers details"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((e) => !e)}
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: 16,
        }}
      >
        <Text style={{
          fontSize: 14,
          fontWeight: '600',
          color: isDark ? '#F0F0F5' : C.text,
        }}>
          Prize Tiers
        </Text>
        <ChevronIcon size={18} color={iconColor} />
      </Pressable>

      {expanded && (
        <View testID="prize-tier-content" style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
          {PRIZE_TIERS.map((row) => (
            <View
              key={row.tier}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingVertical: 8,
                borderBottomWidth: 1,
                borderBottomColor: isDark ? C.borderDark : C.border,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: '500', color: isDark ? '#F0F0F5' : C.text }}>
                {row.tier}
              </Text>
              <Text style={{ fontSize: 13, color: isDark ? '#9CA3AF' : C.textSecondary }}>
                {row.prize}
              </Text>
            </View>
          ))}
          <Text style={{
            fontSize: 11,
            color: isDark ? '#6B7280' : C.textMuted,
            marginTop: 8,
            textAlign: 'center',
          }}>
            Reference only. Actual prizes vary by draw. Source: Pais.co.il
          </Text>
        </View>
      )}
    </View>
  );
}
