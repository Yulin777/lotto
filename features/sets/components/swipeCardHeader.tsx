import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { icons } from '@/design-system';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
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
        {canShowFilters ? (
          <Pressable
            {...counterProps}
            accessibilityRole="button"
            accessibilityLabel={t('bulk.filtersCount', { count: appliedFilters })}
            accessibilityState={{ expanded: showFilters }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
          >
            <icons.Sparkles size={12} color={colors.accent} />
            <Text
              style={{
                color: showFilters ? colors.text : colors.textSecondary,
                fontSize: 12,
                fontWeight: '500',
                fontVariant: ['tabular-nums'],
              }}
            >
              {t('bulk.filtersCount', { count: appliedFilters })}
            </Text>
          </Pressable>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <icons.Sparkles size={12} color={colors.accent} />
            <Text
              style={{
                color: colors.textSecondary,
                fontSize: 12,
                fontWeight: '500',
                fontVariant: ['tabular-nums'],
              }}
            >
              {t('bulk.filtersCount', { count: appliedFilters })}
            </Text>
          </View>
        )}
      </View>

      {showFilters && canShowFilters && (
        <AppliedFiltersList labels={filterLabels} testID="swipe-card-filters" />
      )}
    </>
  );
}
