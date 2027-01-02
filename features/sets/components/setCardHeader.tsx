import { View, Text } from 'react-native';
import { icons } from '@/design-system';
import { useTheme } from '@/lib/theme';
import { FilterCounter } from './filterCounter';
import type { CounterProps } from './filterDetails';

interface SetCardHeaderProps {
  /** Source label, with the filter count appended for Expert Pick sets. */
  badgeText: string;
  isGuruPick: boolean;
  isPinned: boolean;
  canShowFilters: boolean;
  showFilters: boolean;
  counterProps: CounterProps;
  onLongPress: () => void;
  createdAtLabel: string;
}

/** The source badge, the pin marker and the creation date at the top of a set card (#112). */
export function SetCardHeader({
  badgeText,
  isGuruPick,
  isPinned,
  canShowFilters,
  showFilters,
  counterProps,
  onLongPress,
  createdAtLabel,
}: SetCardHeaderProps) {
  const { colors } = useTheme();

  // Open or closed decides the emphasis; a card with no filters to show keeps the
  // source colour instead of advertising a list it cannot open.
  const badgeColor = canShowFilters
    ? showFilters
      ? colors.text
      : colors.accent
    : isGuruPick
      ? colors.accent
      : colors.textSecondary;

  const badgeStyle = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    backgroundColor: isGuruPick ? colors.accentSubtle : colors.surfaceSecondary,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  };

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {/* Long-pressing the badge still opens the pin/delete menu (#323). */}
        <FilterCounter
          canShowFilters={canShowFilters}
          showFilters={showFilters}
          counterProps={counterProps}
          accessibilityLabel={badgeText}
          onLongPress={onLongPress}
          testID="set-card-filter-badge"
          style={badgeStyle}
        >
          {isGuruPick && <icons.Sparkles size={11} color={colors.accent} />}
          <Text style={{ fontSize: 11.5, fontWeight: '600', color: badgeColor }}>{badgeText}</Text>
        </FilterCounter>
        {isPinned && <icons.Pin size={13} color={colors.strong} />}
      </View>
      <Text
        style={{
          fontSize: 12,
          color: colors.textMuted,
          fontVariant: ['tabular-nums'],
        }}
      >
        {createdAtLabel}
      </Text>
    </View>
  );
}
