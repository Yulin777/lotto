import { Modal, Pressable, Text, View } from 'react-native';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

interface DeleteConfirmSheetProps {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteConfirmSheet({ visible, onConfirm, onCancel }: DeleteConfirmSheetProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
      <Pressable
        accessible={false} // backdrop: dismiss-only
        testID="delete-sheet-backdrop"
        style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }}
        onPress={onCancel}
      >
        <Pressable
          accessible={false} // inner sheet: taps must not reach the backdrop
          onPress={() => {}}
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            borderTopWidth: 1,
            borderColor: colors.border,
            paddingHorizontal: 20,
            paddingTop: 22,
            paddingBottom: 34,
          }}
        >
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
        </Pressable>
      </Pressable>
    </Modal>
  );
}
