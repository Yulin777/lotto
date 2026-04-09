import { View, Text, Pressable } from 'react-native';
import { Bell } from 'lucide-react-native';
import { registerForPushNotifications } from './notificationService';
import { useUIStore } from '@/features/ui/uiStore';

interface NotificationPromptProps {
  onDismiss: () => void;
}

export function NotificationPrompt({ onDismiss }: NotificationPromptProps) {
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
    <View style={{
      marginHorizontal: 16,
      marginTop: 12,
      padding: 16,
      borderRadius: 12,
      backgroundColor: '#1C1C24',
      borderWidth: 1,
      borderColor: '#2D2D3A',
    }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <Bell size={20} color="#7C3AED" />
        <Text style={{ color: '#F0F0F5', fontSize: 15, fontWeight: '600', flex: 1 }}>
          Get notified when results are in?
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable
          onPress={handleLater}
          accessibilityRole="button"
          accessibilityLabel="Maybe later"
          style={{
            flex: 1,
            minHeight: 40,
            borderRadius: 9999,
            borderWidth: 1.5,
            borderColor: '#2D2D3A',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#9CA3AF', fontWeight: '600', fontSize: 14 }}>
            Later
          </Text>
        </Pressable>
        <Pressable
          onPress={handleEnable}
          accessibilityRole="button"
          accessibilityLabel="Enable notifications"
          style={{
            flex: 1,
            minHeight: 40,
            borderRadius: 9999,
            backgroundColor: '#7C3AED',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>
            Enable
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
