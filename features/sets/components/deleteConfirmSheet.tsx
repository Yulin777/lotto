import { Modal, Pressable, Text, View } from 'react-native';

interface DeleteConfirmSheetProps {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteConfirmSheet({ visible, onConfirm, onCancel }: DeleteConfirmSheetProps) {
  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onCancel}>
      {/* Backdrop */}
      <Pressable
        testID="delete-sheet-backdrop"
        className="flex-1"
        style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
        onPress={onCancel}
      />
      {/* Sheet */}
      <View className="bg-surface dark:bg-surface-dark rounded-t-3xl px-screenPadding pt-6 pb-10">
        <Text className="text-heading text-text dark:text-text-dark text-center mb-2">
          Delete this set?
        </Text>
        <Text className="text-body text-textSecondary dark:text-textSecondary-dark text-center mb-6">
          This can't be undone.
        </Text>
        {/* Delete button — destructive style */}
        <Pressable
          accessibilityRole="button"
          onPress={onConfirm}
          className="items-center justify-center py-3 mb-3"
          style={{ minHeight: 48 }}
        >
          <Text className="text-body font-semibold text-primary dark:text-primary-dark">
            Delete
          </Text>
        </Pressable>
        {/* Cancel button — secondary style */}
        <Pressable
          accessibilityRole="button"
          onPress={onCancel}
          className="items-center justify-center py-3 rounded-xl border border-border dark:border-border-dark"
          style={{ minHeight: 48 }}
        >
          <Text className="text-body font-semibold text-text dark:text-text-dark">
            Cancel
          </Text>
        </Pressable>
      </View>
    </Modal>
  );
}
