import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import {
  Button,
  Card,
  Icon,
  IconButton,
  Row,
  Screen,
  Stack,
  Text,
  icons,
  radius,
  spacing,
  useTheme,
} from '@/design-system';
import { showAlert } from '@/lib/alert';
import { useTranslation, translate, type TranslationKey } from '@/lib/i18n';

const BENEFITS: { icon: typeof icons.Sparkles; labelKey: TranslationKey; detailKey?: TranslationKey }[] = [
  { icon: icons.Sparkles, labelKey: 'upgrade.unlimitedSets', detailKey: 'upgrade.free10' },
  { icon: icons.Crown, labelKey: 'upgrade.unlimitedGuru', detailKey: 'upgrade.free3week' },
  { icon: icons.BarChart3, labelKey: 'upgrade.fullHistory' },
  { icon: icons.Star, labelKey: 'upgrade.prioritySupport' },
];

function handlePurchase() {
  showAlert(translate('upgrade.comingSoon'), translate('upgrade.comingSoonBody'));
}

function handleRestore() {
  showAlert(translate('upgrade.restore'), translate('upgrade.noPurchases'));
}

/**
 * Upgrade / paywall modal (DS-5 proof migration, #214): the whole
 * screen composes DS primitives — Screen (safe-area + bg + scroll),
 * IconButton close, Text type steps, Card benefits shell, Button
 * CTAs — with zero inline styles. Purchase/restore handlers are
 * unchanged alert stubs; no IAP or entitlement logic lives here.
 *
 * The only hand-rolled pieces are the hero medallion and the benefit
 * icon tiles: no DS primitive owns an icon-in-a-shape yet (EmptyState
 * is a title/body composition; benefit rows are the ListRow pattern
 * DS-8 #216 adopts). They are token-styled in the co-located
 * StyleSheet below, not inline. Sheet/Chip/Badge are deliberately
 * not used: this is a full-screen modal route, not a sheet, and
 * nothing here is selectable or a status pill.
 *
 * Off-scale pre-migration values round to the nearest token
 * (DS-3 position). Equidistant values split by kind on this screen:
 * spacing and heights round DOWN, deliberately, because DS
 * line-heights and the >=44pt target floor already add height, so
 * rounding spacing down preserves the screen's overall rhythm
 * (title margin 6->xs, subtitle/card margin 28->xl, benefit gap
 * 14->md, plan gap 10->sm, plan-row margin 20->lg; CTA height
 * 50->md 48 and plan height 46->sm 44 follow the same rule, and
 * their labels land on the nearer type step). Icon sizes and
 * radius round UP instead: benefit icons 18->md 20, the close X
 * 18->20 (IconButton sm's md glyph), and tile radius 10->md 12,
 * the last to sit in the same radius family as the buttons.
 * Intentional deltas beyond rounding are listed in the PR body.
 */
export default function UpgradeModal() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const themed = useMemo(
    () =>
      StyleSheet.create({
        medallion: {
          backgroundColor: colors.accentSubtle,
          borderColor: colors.border,
        },
        tile: {
          backgroundColor: colors.surfaceSecondary,
        },
      }),
    [colors],
  );

  return (
    <Screen
      testID="upgrade-screen"
      scroll
      padding="xl"
      edges={['top', 'bottom', 'start', 'end']}
      header={
        <Row justify="end">
          <IconButton
            testID="upgrade-close"
            icon={icons.X}
            variant="secondary"
            size="sm"
            accessibilityLabel={t('common.close')}
            onPress={() => router.back()}
          />
        </Row>
      }
    >
      <Stack align="center">
        <View testID="upgrade-medallion" style={[styles.medallion, themed.medallion]}>
          <Icon icon={icons.Crown} size="lg" tone="accent" />
        </View>

        <Text
          testID="upgrade-title"
          variant="display"
          align="center"
          accessibilityRole="header"
          style={styles.title}
        >
          {t('upgrade.title')}
        </Text>

        <Text variant="body" tone="secondary" align="center" style={styles.subtitle}>
          {t('upgrade.subtitle')}
        </Text>

        <Card testID="upgrade-benefits" padding="lg" gap="lg" style={styles.benefits}>
          {BENEFITS.map(({ icon, labelKey, detailKey }, index) => (
            <Row key={labelKey} testID={`upgrade-benefit-${index}`} gap="md" align="center">
              <View testID={`upgrade-benefit-tile-${index}`} style={[styles.tile, themed.tile]}>
                <Icon icon={icon} size="md" tone="accent" />
              </View>
              <Stack style={styles.benefitText}>
                <Text variant="body">{t(labelKey)}</Text>
                {detailKey ? (
                  <Text variant="captionSm" tone="secondary">
                    {t(detailKey)}
                  </Text>
                ) : null}
              </Stack>
            </Row>
          ))}
        </Card>

        <Button
          testID="upgrade-trial"
          variant="primary"
          size="md"
          accessibilityLabel={t('upgrade.trial')}
          onPress={handlePurchase}
          style={styles.trial}
        >
          {t('upgrade.trial')}
        </Button>

        <Row testID="upgrade-plans" gap="sm" style={styles.plans}>
          <Button
            testID="upgrade-monthly"
            variant="secondary"
            size="sm"
            accessibilityLabel={t('upgrade.monthlyA11y', { price: '9.90' })}
            onPress={handlePurchase}
            style={styles.plan}
          >
            {t('upgrade.monthly', { price: '9.90' })}
          </Button>
          <Button
            testID="upgrade-yearly"
            variant="secondary"
            size="sm"
            accessibilityLabel={t('upgrade.yearlyA11y', { price: '89.90' })}
            onPress={handlePurchase}
            style={styles.plan}
          >
            {t('upgrade.yearly', { price: '89.90' })}
          </Button>
        </Row>

        <Button
          testID="upgrade-restore"
          variant="ghost"
          size="sm"
          accessibilityLabel={t('upgrade.restore')}
          onPress={handleRestore}
          style={styles.restore}
        >
          {t('upgrade.restore')}
        </Button>
      </Stack>
    </Screen>
  );
}

// Layout only, on DS tokens; the medallion/tile diameters (60/36)
// have no spacing-scale step and stay exact, like delete-confirm's
// shell padding in DS-7. Restore's bottom margin plus Screen's xl
// scroll padding reproduce the pre-migration 48dp scroll-end inset.
const styles = StyleSheet.create({
  medallion: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: { marginBottom: spacing.xs },
  subtitle: { marginBottom: spacing.xl },
  benefits: { width: '100%', marginBottom: spacing.xl },
  tile: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitText: { flex: 1 },
  trial: { width: '100%', marginBottom: spacing.md },
  // Row takes no margins (DS-3 clamp): the plan-row spacing below it
  // (20 equidistant -> lg) lives on restore's marginTop instead.
  plans: { width: '100%' },
  plan: { flex: 1 },
  restore: { marginTop: spacing.lg, marginBottom: spacing.xl },
});
