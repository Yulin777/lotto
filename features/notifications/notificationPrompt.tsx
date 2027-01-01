import { useTranslation } from '@/lib/i18n';
import { View, Text, Pressable } from 'react-native';
import { icons } from '@/design-system';
import { registerForPushNotifications } from './notificationService';
import { useUIStore } from '@/features/ui/uiStore';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

interface NotificationPromptProps {
  onDismiss: () => void;
}

export function NotificationPrompt({ onDismiss }: NotificationPromptProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const setNotificationsEnabled = useUIStore((s) => s.setNotificationsEnabled);
  const incrementPromptCount = useUIStore((s) => s.incrementNotificationPromptCount);

  const handleEnable = async () => {
    const result = await registerForPushNotifications();
    setNotificationsEnabled(result.granted);
    incrementPromptCount();
    onDismiss();
  };

  const handleLater = () => {
    incrementPromptCount();
    onDismiss();
  };

  return (
    <View
      style={{
        marginHorizontal: 16,
        marginTop: 14,
        padding: 16,
        borderRadius: 14,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <icons.Bell size={18} color={colors.accent} />
        <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '600', flex: 1 }}>
          {t('notifications.prompt')}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <ThemedPressable
          onPress={handleLater}
          accessibilityRole="button"
          accessibilityLabel={t('notifications.laterA11y')}
          style={{
            flex: 1,
            minHeight: 40,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surfaceSecondary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: colors.textSecondary, fontWeight: '600', fontSize: 13.5 }}>
            {t('notifications.later')}
          </Text>
        </ThemedPressable>
        <ThemedPressable
          onPress={handleEnable}
          accessibilityRole="button"
          accessibilityLabel={t('notifications.enableA11y')}
          style={{
            flex: 1,
            minHeight: 40,
            borderRadius: 10,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: colors.primaryText, fontWeight: '600', fontSize: 13.5 }}>
            {t('notifications.enable')}
          </Text>
        </ThemedPressable>
      </View>
    </View>
  );
}
