import { useState, useCallback, useRef } from 'react';
import { Pressable, Text, View, Modal } from 'react-native';
import { useIsDark } from '@/lib/useIsDark';
import { Info } from 'lucide-react-native';
import { C } from '@/constants/Colors';

interface WidgetHeaderProps {
  title: string;
  description: string;
  titleSize?: number;
  right?: React.ReactNode;
}

export function WidgetHeader({ title, description, titleSize = 16, right }: WidgetHeaderProps) {
  const isDark = useIsDark();
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => setOpen((v) => !v), []);

  return (
    <View style={{ marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ fontSize: titleSize, fontWeight: '700', color: isDark ? '#F0F0F5' : C.text }}>
          {title}
        </Text>
        <Pressable
          onPress={toggle}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Show info"
          style={{ marginLeft: 6 }}
        >
          <Info size={14} color={open ? C.primary : C.textMuted} />
        </Pressable>
        {right && <View style={{ marginLeft: 'auto' }}>{right}</View>}
      </View>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={toggle}
      >
        <Pressable
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.3)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 32,
          }}
          onPress={toggle}
        >
          <View
            style={{
              backgroundColor: isDark ? C.surfaceDark : C.surface,
              borderRadius: 12,
              padding: 16,
              maxWidth: 300,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: isDark ? 0 : 0.15,
              shadowRadius: 12,
              elevation: isDark ? 0 : 8,
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: '700', color: isDark ? '#F0F0F5' : C.text, marginBottom: 6 }}>
              {title}
            </Text>
            <Text style={{ fontSize: 13, color: isDark ? C.textMuted : '#4B5563', lineHeight: 20 }}>
              {description}
            </Text>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}
