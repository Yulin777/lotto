import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { formatJackpotFull } from '@/lib/jackpotFormat';
import { useDrawPrizes } from '../useDrawPrizes';
import { useJackpot } from '../useJackpot';
import type { PrizeTierView } from '../prizeTiers';

/**
 * The Results prize table, from stored draw data (#166).
 *
 * Two numbers per tier: what a winning ticket actually got in the latest draw, and
 * the median over recent draws. The 6 + Strong row is the exception: it shows the
 * upcoming draw's jackpot, because that tier's payout is the jackpot and its median
 * would answer a question about the past when the user is asking about the next draw.
 */
export function PrizeTierTable({ drawNumber }: { drawNumber: number | null }) {
  const { colors } = useTheme();
  const { t, language } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const { views, isLoading, isError } = useDrawPrizes(drawNumber);
  const { jackpot } = useJackpot();

  const ChevronIcon = expanded ? ChevronUp : ChevronDown;
  // The 6 + Strong row is the jackpot line above the columns, so the columns start at 6.
  const payoutRows = views.filter((view) => view.tier !== '6+strong');
  // Every lotto draw carries every tier, so the samples are close; the smallest one
  // is what the table can honestly claim the typical values stand on.
  const samples = views.filter((view) => view.typical !== null).map((view) => view.sampleSize);
  const sampleSize = samples.length > 0 ? Math.min(...samples) : 0;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Pressable
        testID="prize-tier-header"
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={t('results.prizeTiersA11y')}
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((e) => !e)}
        style={styles.header}
      >
        <Text style={[styles.headerLabel, { color: colors.text }]}>{t('results.prizeTiers')}</Text>
        <ChevronIcon size={17} color={colors.textSecondary} />
      </Pressable>

      {expanded && (
        <View testID="prize-tier-content" style={styles.content}>
          <View testID="prize-tier-jackpot" style={styles.jackpotRow}>
            <Text style={[styles.jackpotLabel, { color: colors.text }]}>
              {t('results.tierStrong', { count: 6 })}
            </Text>
            <Text style={[styles.jackpotValue, { color: colors.primary }]}>
              {jackpot ? formatJackpotFull(jackpot, language) : t('results.jackpotVaries')}
            </Text>
          </View>

          <View style={[styles.columnHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.columnSpacer, { color: colors.textMuted }]} />
            <Text style={[styles.columnLabel, { color: colors.textMuted }]}>
              {t('results.prizeTiersLastDraw')}
            </Text>
            <Text style={[styles.columnLabel, { color: colors.textMuted }]}>
              {t('results.prizeTiersTypical')}
            </Text>
          </View>

          {isLoading ? (
            <Text style={[styles.loading, { color: colors.textMuted }]}>{t('results.loading')}</Text>
          ) : isError ? (
            // A failed fetch and an empty draw both leave the cells blank; only this
            // line tells the user which one they are looking at.
            <Text style={[styles.loading, { color: colors.textMuted }]}>
              {t('results.prizeTiersLoadFailed')}
            </Text>
          ) : (
            payoutRows.map((view, idx) => (
              <PrizeTierRow
                key={view.tier}
                view={view}
                isLast={idx === payoutRows.length - 1}
                format={(amount) => formatJackpotFull(amount, language)}
              />
            ))
          )}

          {sampleSize > 0 && (
            <Text style={[styles.note, { color: colors.textMuted }]}>
              {t('results.prizeTiersSample', { count: sampleSize })}
            </Text>
          )}
          <Text style={[styles.note, { color: colors.textMuted }]}>{t('results.prizeNote')}</Text>
        </View>
      )}
    </View>
  );
}

/** One payout tier: label, the last draw's payout, and the typical one. */
function PrizeTierRow({
  view,
  isLast,
  format,
}: {
  view: PrizeTierView;
  isLast: boolean;
  format: (amount: number) => string;
}) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const label = view.strong ? t('results.tierStrong', { count: view.count }) : String(view.count);

  return (
    <View
      testID={`prize-tier-row-${view.tier}`}
      style={[
        styles.row,
        { borderBottomColor: colors.border, borderBottomWidth: isLast ? 0 : 1 },
      ]}
    >
      <View style={styles.rowLabel}>
        <Text style={[styles.rowLabelText, { color: colors.text }]}>{label}</Text>
        {view.winners !== null && view.winners > 0 && (
          <Text style={[styles.winners, { color: colors.textMuted }]}>
            {t('results.prizeTiersWinners', { count: view.winners })}
          </Text>
        )}
      </View>
      <View style={styles.amountCell}>
        <Text style={[styles.amount, { color: colors.textSecondary }]}>
          {view.lastDraw === null ? t('results.prizeTiersNoData') : format(view.lastDraw)}
        </Text>
      </View>
      <View style={styles.amountCell}>
        <Text style={[styles.amount, { color: colors.textSecondary }]}>
          {view.typical === null ? t('results.prizeTiersNoData') : format(view.typical)}
        </Text>
      </View>
    </View>
  );
}

// Static layout lives here; only colours are inline, because they come from the theme.
const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, marginTop: 8, marginBottom: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  headerLabel: { fontSize: 14.5, fontWeight: '600' },
  content: { paddingHorizontal: 16, paddingBottom: 16 },
  jackpotRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9 },
  jackpotLabel: { fontSize: 13.5, fontWeight: '600' },
  jackpotValue: { fontSize: 13.5, fontWeight: '600', fontVariant: ['tabular-nums'] },
  columnHeader: { flexDirection: 'row', paddingBottom: 6, borderBottomWidth: 1 },
  columnSpacer: { fontSize: 11.5, flex: 1 },
  columnLabel: { fontSize: 11.5, width: 92, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9 },
  rowLabel: { flex: 1 },
  rowLabelText: { fontSize: 13.5, fontWeight: '500' },
  winners: { fontSize: 11 },
  amountCell: { width: 92, alignItems: 'center' },
  amount: { fontSize: 13.5, fontVariant: ['tabular-nums'] },
  loading: { fontSize: 12.5, paddingVertical: 12, textAlign: 'center' },
  note: { fontSize: 11.5, marginTop: 10, textAlign: 'center' },
});
