import { StyleSheet, View } from 'react-native';
import { Button, Sheet, Text, spacing } from '@/design-system';
import { useTranslation } from '@/lib/i18n';

interface DeleteConfirmSheetProps {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Delete confirmation (DS-7 shell #213, DS-9 content #217): the
 * second migrated screen after the DS-5 upgrade proof, so the
 * DS-usage ratchet (scripts/ci/checkDsUsage.cjs) holds it to no raw
 * RN Text and no inline-style baseline entry.
 *
 * Content now composes DS Text/Button. Deltas from the pre-DS
 * hand-rolled content, deliberate and listed for review: title
 * 18/600 -> heading step 17/600, margin 6 -> spacing.xs; body
 * 14 -> bodySm 13.5, margin 22 -> spacing.lg; buttons 46pt ->
 * Button md 48pt with the body 15/600 label exact, delete margin
 * 10 -> spacing.sm; the solid danger fill with a white label
 * becomes Button destructive (dangerSubtle fill, danger label and
 * border — the variant rejected a solid fill because no
 * dangerText token keeps AA in dark, see buttonVariants.ts), and
 * cancel's surfaceSecondary fill becomes Button secondary
 * (surface + borderStrong). Riding along with DS Text/Button
 * (review R1, disclosed rather than smuggled): body weight
 * 400 (RN default) -> bodySm 500; explicit lineHeights replace
 * platform defaults (title 22, body 19, button label 21);
 * pressed feedback ThemedPressable opacity 0.85 -> Button scale
 * 0.98; delete gains Button's 1dp border (was borderless) and
 * both buttons gain paddingHorizontal spacing.lg (was 0; only
 * bites on long labels/truncation); title gains
 * accessibilityRole="header". The shell content padding stays
 * the exact pre-migration 20/22/34. Cancel is the labelled way
 * out, so the backdrop stays dismiss-only/hidden from assistive
 * tech.
 */
export function DeleteConfirmSheet({ visible, onConfirm, onCancel }: DeleteConfirmSheetProps) {
  const { t } = useTranslation();

  return (
    <Sheet
      testID="delete-sheet"
      visible={visible}
      onClose={onCancel}
      accessibilityLabel={t('mySets.deleteTitle')}
      padding="none"
    >
      <View testID="delete-sheet-content" style={styles.content}>
        <Text
          testID="delete-sheet-title"
          variant="heading"
          align="center"
          accessibilityRole="header"
          style={styles.title}
        >
          {t('mySets.deleteTitle')}
        </Text>
        <Text
          testID="delete-sheet-body"
          variant="bodySm"
          tone="secondary"
          align="center"
          style={styles.body}
        >
          {t('mySets.deleteBody')}
        </Text>
        <Button
          testID="delete-sheet-confirm"
          variant="destructive"
          size="md"
          accessibilityLabel={t('common.delete')}
          onPress={onConfirm}
          style={styles.confirm}
        >
          {t('common.delete')}
        </Button>
        <Button
          testID="delete-sheet-cancel"
          variant="secondary"
          size="md"
          accessibilityLabel={t('common.cancel')}
          onPress={onCancel}
        >
          {t('common.cancel')}
        </Button>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // Exact pre-migration shell padding; rounding to the spacing
  // scale is a deliberate visual change for a later migration pass,
  // not smuggled into the shell swap.
  content: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 34 },
  title: { marginBottom: spacing.xs },
  body: { marginBottom: spacing.lg },
  confirm: { marginBottom: spacing.sm },
});
