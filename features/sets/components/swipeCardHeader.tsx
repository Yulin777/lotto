import React from 'react';
import { View, Text } from 'react-native';
import { icons } from '@/design-system';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { FilterCounter } from './filterCounter';
import { AppliedFiltersList } from './filterDetails';
import type { CounterProps } from './filterDetails';

interface SwipeCardHeaderProps {
  index: number;
  total: number;
  appliedFilters: number;
  /** Filter labels to list when the counter is tapped open. */
  filterLabels: string[];
  canShowFilters: boolean;
  showFilters: boolean;
  counterProps: CounterProps;
}

/** Card position and the Expert Pick filter counter, with the opened filter list (#112). */
export function SwipeCardHeader({
  index,
  total,
  appliedFilters,
  filterLabels,
  canShowFilters,
  showFilters,
  counterProps,
}: SwipeCardHeaderProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const countLabel = t('bulk.filtersCount', { count: appliedFilters });
  const countColor = canShowFilters && showFilters ? colors.text : colors.textSecondary;

  return (
    <>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 10,
        }}
      >
        <Text
          style={{
            color: colors.textMuted,
            fontSize: 12,
            fontWeight: '500',
            fontVariant: ['tabular-nums'],
          }}
        >
          {index + 1} / {total}
        </Text>
        <FilterCounter
          canShowFilters={canShowFilters}
          showFilters={showFilters}
          counterProps={counterProps}
          accessibilityLabel={countLabel}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
        >
          <icons.Sparkles size={12} color={colors.accent} />
          <Text
            style={{
              color: countColor,
              fontSize: 12,
              fontWeight: '500',
              fontVariant: ['tabular-nums'],
            }}
          >
            {countLabel}
          </Text>
        </FilterCounter>
      </View>

      {showFilters && canShowFilters && (
        <AppliedFiltersList labels={filterLabels} testID="swipe-card-filters" />
      )}
    </>
  );
}
