import { Text } from 'react-native';

const COMBINATIONS: Record<number, number> = {
  8: 28,
  10: 210,
  12: 924,
};

interface CombinationBadgeProps {
  setSize: number;
}

export function CombinationBadge({ setSize }: CombinationBadgeProps) {
  const count = COMBINATIONS[setSize];
  if (!count) return null;

  return (
    <Text className="text-caption text-textSecondary dark:text-textSecondary-dark text-center mt-1">
      Covers {count} combinations
    </Text>
  );
}
