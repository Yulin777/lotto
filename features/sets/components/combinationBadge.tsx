import { Text } from 'react-native';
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
      Covers {count} combinations
    </Text>
  );
}
