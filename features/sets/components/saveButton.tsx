import { useTranslation } from '@/lib/i18n';
import { Pressable, Text } from 'react-native';
import { Check } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

interface SaveButtonProps {
  onSave: () => void;
  disabled?: boolean;
  isDrawDay?: boolean;
}

export function SaveButton({ onSave, disabled, isDrawDay }: SaveButtonProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const label = isDrawDay ? t('build.lockInBeforeDraw') : t('common.saveSet');

  const bg = disabled
    ? colors.surfaceSecondary
    : isDrawDay
      ? colors.accent
      : colors.primary;

  const fg = disabled
    ? colors.textMuted
    : isDrawDay
      ? '#FFFFFF'
      : colors.primaryText;

  return (
    <ThemedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onSave}
      disabled={disabled}
      style={{
        backgroundColor: bg,
        borderWidth: disabled ? 1 : 0,
        borderColor: colors.border,
        borderRadius: 12,
        paddingHorizontal: 24,
        paddingVertical: 13,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginHorizontal: 16,
        minHeight: 48,
      }}
    >
      <Check size={17} color={fg} strokeWidth={2.2} style={{ marginEnd: 8 }} />
      <Text style={{ fontSize: 15, fontWeight: '600', color: fg }}>
        {label}
      </Text>
    </ThemedPressable>
  );
}
