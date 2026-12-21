import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';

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
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);

  const ChevronIcon = expanded ? ChevronUp : ChevronDown;

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.border,
        marginTop: 8,
        marginBottom: 12,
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
        <Text style={{ fontSize: 14.5, fontWeight: '600', color: colors.text }}>
          Prize Tiers
        </Text>
        <ChevronIcon size={17} color={colors.textSecondary} />
      </Pressable>

      {expanded && (
        <View testID="prize-tier-content" style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
          {PRIZE_TIERS.map((row, idx) => (
            <View
              key={row.tier}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingVertical: 9,
                borderBottomWidth: idx < PRIZE_TIERS.length - 1 ? 1 : 0,
                borderBottomColor: colors.border,
              }}
            >
              <Text style={{ fontSize: 13.5, fontWeight: '500', color: colors.text }}>
                {row.tier}
              </Text>
              <Text style={{ fontSize: 13.5, color: colors.textSecondary, fontVariant: ['tabular-nums'] }}>
                {row.prize}
              </Text>
            </View>
          ))}
          <Text
            style={{
              fontSize: 11.5,
              color: colors.textMuted,
              marginTop: 10,
              textAlign: 'center',
            }}
          >
            Reference only. Actual prizes vary by draw. Source: Pais.co.il
          </Text>
        </View>
      )}
    </View>
  );
}
