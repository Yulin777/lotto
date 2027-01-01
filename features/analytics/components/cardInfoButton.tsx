import { useTranslation } from '@/lib/i18n';
import { useState, useCallback } from 'react';
import { Pressable, Text, View, Modal } from 'react-native';
import { icons } from '@/design-system';
import { useTheme } from '@/lib/theme';

interface WidgetHeaderProps {
  title: string;
  description: string;
  titleSize?: number;
  right?: React.ReactNode;
}

export function WidgetHeader({ title, description, titleSize = 15, right }: WidgetHeaderProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => setOpen((v) => !v), []);

  return (
    <View style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text
          style={{
            fontSize: titleSize,
            fontWeight: '600',
            letterSpacing: -0.2,
            color: colors.text,
          }}
        >
          {title}
        </Text>
        <Pressable
          onPress={toggle}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('analytics.showInfo')}
        >
          <icons.Info size={14} color={open ? colors.text : colors.textMuted} />
        </Pressable>
        {right && <View style={{ marginInlineStart: 'auto' }}>{right}</View>}
      </View>

      <Modal visible={open} transparent animationType="fade" onRequestClose={toggle}>
        <Pressable
          // Backdrop: dismiss-only. The sheet below carries its own labelled close
          // control, because a backdrop tap is not something a screen reader can
          // announce or reach (#92 review).
          accessible={false}
          style={{
            flex: 1,
            backgroundColor: colors.overlay,
            justifyContent: 'center',
            alignItems: 'center',
            padding: 32,
          }}
          onPress={toggle}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 18,
              maxWidth: 310,
            }}
          >
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text, marginBottom: 6 }}>
              {title}
            </Text>
            <Text style={{ fontSize: 13.5, lineHeight: 20, color: colors.textSecondary }}>
              {description}
            </Text>
            <Pressable
              onPress={toggle}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              hitSlop={8}
              style={{ marginTop: 12, alignSelf: 'flex-end', paddingVertical: 4, paddingHorizontal: 8 }}
            >
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                {t('common.close')}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}
