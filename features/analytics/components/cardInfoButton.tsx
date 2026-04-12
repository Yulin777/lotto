import { useState, useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Info } from 'lucide-react-native';

interface WidgetHeaderProps {
  title: string;
  description: string;
  titleSize?: number;
  right?: React.ReactNode;
}

export function WidgetHeader({ title, description, titleSize = 16, right }: WidgetHeaderProps) {
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => setOpen((v) => !v), []);

  return (
    <View style={{ marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ fontSize: titleSize, fontWeight: '700', color: '#1A1A2E' }}>
          {title}
        </Text>
        <Pressable
          onPress={toggle}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Show info"
          style={{ marginLeft: 6 }}
        >
          <Info size={14} color={open ? '#DC2626' : '#9CA3AF'} />
        </Pressable>
        {right && <View style={{ marginLeft: 'auto' }}>{right}</View>}
      </View>
      {open && (
        <Text style={{ fontSize: 11, color: '#6B7280', lineHeight: 16, marginTop: 6 }}>
          {description}
        </Text>
      )}
    </View>
  );
}
