import { Text } from 'react-native';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

const COMBINATIONS: Record<number, number> = {
  8: 28,
  10: 210,
  12: 924,
};

interface CombinationBadgeProps {
  setSize: number;
}

export function CombinationBadge({ setSize }: CombinationBadgeProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const count = COMBINATIONS[setSize];
  if (!count) return null;

  return (
    <Text
      style={{
        fontSize: 12,
        color: colors.textSecondary,
        textAlign: 'center',
        marginTop: 6,
        fontVariant: ['tabular-nums'],
      }}
    >
      {t('build.coversCombinations', { count })}
    </Text>
  );
}
