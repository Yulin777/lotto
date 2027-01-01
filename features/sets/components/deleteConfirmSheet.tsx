import { StyleSheet, Text, View } from 'react-native';
import { Sheet } from '@/design-system';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

interface DeleteConfirmSheetProps {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Delete confirmation (DS-7, #213): first modal shell migrated onto
 * the DS Sheet. The shell (Modal, overlay backdrop, surface, top
 * radius/border, fade, backdrop/back dismiss) is Sheet's; content
 * below is unchanged, including its exact off-scale padding
 * (20/22/34) in a co-located StyleSheet, so the migration is
 * parity by construction. Cancel is the labelled way out, so the
 * backdrop stays dismiss-only/hidden from assistive tech.
 */
export function DeleteConfirmSheet({ visible, onConfirm, onCancel }: DeleteConfirmSheetProps) {
  const { colors } = useTheme();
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
          style={{
            fontSize: 18,
            fontWeight: '600',
            color: colors.text,
            textAlign: 'center',
            marginBottom: 6,
          }}
        >
          {t('mySets.deleteTitle')}
        </Text>
        <Text
          style={{
            fontSize: 14,
            color: colors.textSecondary,
            textAlign: 'center',
            marginBottom: 22,
          }}
        >
          {t('mySets.deleteBody')}
        </Text>
        <ThemedPressable
          accessibilityLabel={t('common.delete')}
          accessibilityRole="button"
          onPress={onConfirm}
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 13,
            marginBottom: 10,
            borderRadius: 12,
            backgroundColor: colors.danger,
            minHeight: 46,
          }}
        >
          <Text style={{ fontSize: 15, fontWeight: '600', color: '#FFFFFF' }}>
            {t('common.delete')}
          </Text>
        </ThemedPressable>
        <ThemedPressable
          accessibilityLabel={t('common.cancel')}
          accessibilityRole="button"
          onPress={onCancel}
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 13,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surfaceSecondary,
            minHeight: 46,
          }}
        >
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
            {t('common.cancel')}
          </Text>
        </ThemedPressable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // Exact pre-migration shell padding; rounding to the spacing
  // scale is a deliberate visual change for a later migration pass,
  // not smuggled into the shell swap.
  content: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 34 },
});
