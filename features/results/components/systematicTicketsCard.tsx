import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { formatJackpotFull } from '@/lib/jackpotFormat';
import { systematicPrizeTable } from '@/lib/systematicPrizes';
import type { TierPrizes } from '@/lib/systematicPrizes';
import type { PrizeTier } from '@/lib/paisDrawPrizes';
import { useDrawPrizes } from '../useDrawPrizes';

/** The systematic sizes Pais sells: a ticket of 7 to 12 numbers. */
const SIZES = [7, 8, 9, 10, 11, 12] as const;

/**
 * What a systematic ticket pays for each number of matches (#166).
 *
 * A systematic ticket of k numbers is every 6-number combination of them, so the
 * payouts come from arithmetic over the stored per-tier prizes rather than from any
 * single combination. The prizes are the last draw's, or the typical payout for a tier
 * nobody won, since Pais publishes 0 ₪ for an unwon tier and a 0 would make every
 * row look like the draw paid nothing.
 */
export function SystematicTicketsCard({ drawNumber }: { drawNumber: number | null }) {
  const { colors } = useTheme();
  const { t, language } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [size, setSize] = useState<number>(8);
  const [strongMatched, setStrongMatched] = useState(false);
  const { views } = useDrawPrizes(drawNumber);

  const ChevronIcon = expanded ? ChevronUp : ChevronDown;
  const prizes: TierPrizes = {};
  for (const view of views) {
    const amount = view.lastDraw ?? view.typical;
    if (amount !== null) prizes[view.tier as PrizeTier] = amount;
  }
  const rows = systematicPrizeTable(size, strongMatched, prizes);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Pressable
        testID="systematic-header"
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={t('results.systematicA11y')}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((e) => !e)}
        style={styles.header}
      >
        <Text style={[styles.headerLabel, { color: colors.text }]}>{t('results.systematicTitle')}</Text>
        <ChevronIcon size={17} color={colors.textSecondary} />
      </Pressable>

      {expanded && (
        <View testID="systematic-content" style={styles.content}>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {t('results.systematicSubtitle', { count: size })}
          </Text>

          <View style={styles.chips}>
            {SIZES.map((option) => {
              const selected = option === size;
              return (
                <Pressable
                  key={option}
                  testID={`systematic-size-${option}`}
                  accessibilityRole="button"
                  accessibilityLabel={t('results.systematicSizeA11y', { count: option })}
                  accessibilityState={{ selected }}
                  onPress={() => setSize(option)}
                  style={[
                    styles.chip,
                    { borderColor: selected ? colors.primary : colors.border },
                    selected ? { backgroundColor: colors.primary } : null,
                  ]}
                >
                  <Text style={[styles.chipLabel, { color: selected ? colors.surface : colors.text }]}>
                    {option}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            testID="systematic-strong"
            accessibilityRole="switch"
            accessibilityLabel={t('results.systematicStrong')}
            accessibilityState={{ checked: strongMatched }}
            onPress={() => setStrongMatched((s) => !s)}
            style={styles.strongToggle}
          >
            <Text style={[styles.strongLabel, { color: colors.text }]}>{t('results.systematicStrong')}</Text>
            <Text style={[styles.strongValue, { color: strongMatched ? colors.primary : colors.textMuted }]}>
              {strongMatched ? t('results.systematicOn') : t('results.systematicOff')}
            </Text>
          </Pressable>

          {rows.map((row, idx) => (
            <View
              key={row.matches}
              testID={`systematic-row-${row.matches}`}
              style={[
                styles.row,
                { borderBottomColor: colors.border, borderBottomWidth: idx < rows.length - 1 ? 1 : 0 },
              ]}
            >
              <View style={styles.rowLabel}>
                <Text style={[styles.rowLabelText, { color: colors.text }]}>
                  {t('results.systematicMatches', { count: row.matches })}
                </Text>
                <Text style={[styles.rowHint, { color: colors.textMuted }]}>
                  {t('results.systematicCombos', { count: row.winningCombinations })}
                </Text>
              </View>
              <Text style={[styles.amount, { color: colors.textSecondary }]}>
                {row.prize > 0 ? formatJackpotFull(row.prize, language) : t('results.prizeTiersNoData')}
              </Text>
            </View>
          ))}

          <Text style={[styles.note, { color: colors.textMuted }]}>{t('results.systematicNote')}</Text>
        </View>
      )}
    </View>
  );
}

// Static layout lives here; only colours are inline, because they come from the theme.
const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, marginBottom: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  headerLabel: { fontSize: 14.5, fontWeight: '600' },
  content: { paddingHorizontal: 16, paddingBottom: 16 },
  subtitle: { fontSize: 12.5, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  chipLabel: { fontSize: 13, fontWeight: '600' },
  strongToggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  strongLabel: { fontSize: 13, fontWeight: '500' },
  strongValue: { fontSize: 13, fontWeight: '600' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9 },
  rowLabel: { flex: 1 },
  rowLabelText: { fontSize: 13.5, fontWeight: '500' },
  rowHint: { fontSize: 11 },
  amount: { fontSize: 13.5, fontVariant: ['tabular-nums'] },
  note: { fontSize: 11.5, marginTop: 10, textAlign: 'center' },
});
