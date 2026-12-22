import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

const PRIZE_TIERS = [
  { count: 6, strong: true, prize: null },
  { count: 6, strong: false, prize: '~₪100,000' },
  { count: 5, strong: true, prize: '~₪5,000' },
  { count: 5, strong: false, prize: '~₪200' },
  { count: 4, strong: true, prize: '~₪200' },
  { count: 4, strong: false, prize: '~₪50' },
  { count: 3, strong: true, prize: '~₪50' },
  { count: 3, strong: false, prize: '~₪10' },
] as const;

export function PrizeTierTable() {
  const { colors } = useTheme();
  const { t } = useTranslation();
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
        accessibilityLabel={t('results.prizeTiersA11y')}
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
          {t('results.prizeTiers')}
        </Text>
        <ChevronIcon size={17} color={colors.textSecondary} />
      </Pressable>

      {expanded && (
        <View testID="prize-tier-content" style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
          {PRIZE_TIERS.map((row, idx) => (
            <View
              key={row.count + (row.strong ? 's' : '')}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingVertical: 9,
                borderBottomWidth: idx < PRIZE_TIERS.length - 1 ? 1 : 0,
                borderBottomColor: colors.border,
              }}
            >
              <Text style={{ fontSize: 13.5, fontWeight: '500', color: colors.text }}>
                {row.strong ? t('results.tierStrong', { count: row.count }) : String(row.count)}
              </Text>
              <Text style={{ fontSize: 13.5, color: colors.textSecondary, fontVariant: ['tabular-nums'] }}>
                {row.prize ?? t('results.jackpotVaries')}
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
            {t('results.prizeNote')}
          </Text>
        </View>
      )}
    </View>
  );
}
