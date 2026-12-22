import { useTranslation } from '@/lib/i18n';
import { Pressable, Text } from 'react-native';
import { Dices } from 'lucide-react-native';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

interface QuickPickButtonProps {
  onQuickPick: () => void;
  disabled?: boolean;
}

export function QuickPickButton({ onQuickPick, disabled }: QuickPickButtonProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <ThemedPressable
      accessibilityRole="button"
      accessibilityLabel={t('build.quickPickA11y')}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onQuickPick}
      disabled={disabled}
      style={{
        backgroundColor: colors.primary,
        borderRadius: 12,
        paddingHorizontal: 18,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 46,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Dices size={17} color={colors.primaryText} strokeWidth={2} style={{ marginEnd: 8 }} />
      <Text style={{ fontSize: 15, fontWeight: '600', color: colors.primaryText }}>
        {t('common.quickPick')}
      </Text>
    </ThemedPressable>
  );
}
