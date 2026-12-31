import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import type { FilteredSet, FilterConfig } from '../types';
import { describeActiveFilters } from '../filterSummary';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { useFilterDetails } from './filterDetails';
import { useSwipeCardAnimation } from './swipeCardGesture';
import { SwipeCardHeader } from './swipeCardHeader';
import { SwipeCardNumbers } from './swipeCardNumbers';

interface SwipeCardProps {
  set: FilteredSet;
  index: number;
  total: number;
  canSave?: boolean;
  /** Expert Pick filters used to generate this card; shown when the filter counter is tapped. */
  filterConfig?: FilterConfig | null;
  onSave: () => void;
  onDismiss: () => void;
}

/**
 * One generated set in the bulk review: swipe right to save, left to dismiss.
 * The gesture and its animation live in `swipeCardGesture.ts`, the parts in
 * `swipeCardHeader.tsx` and `swipeCardNumbers.tsx` (#112).
 */
export const SwipeCard = React.memo(function SwipeCard({
  set,
  index,
  total,
  canSave = true,
  filterConfig,
  onSave,
  onDismiss,
}: SwipeCardProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const appliedFilters = useMemo(() => describeActiveFilters(filterConfig, t), [filterConfig, t]);
  const canShowFilters = appliedFilters.length > 0;
  const { showFilters, counterProps, cardTouchStartProps } = useFilterDetails();

  const { handleLayout, gesture, cardStyle, containerStyle, bgStyle, webTouchAction } =
    useSwipeCardAnimation({
      index,
      canSave,
      onSave,
      onDismiss,
      successColor: colors.success,
      dangerColor: colors.danger,
    });

  return (
    <Animated.View
      onLayout={handleLayout}
      style={[{ borderRadius: 14, overflow: 'hidden' }, containerStyle]}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: 0,
            bottom: 0,
            // eslint-disable-next-line lotto/no-physical-direction -- overlay covers the whole card, both edges
            left: 0,
            // eslint-disable-next-line lotto/no-physical-direction -- overlay covers the whole card, both edges
            right: 0,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            direction: 'ltr',
          },
          bgStyle,
        ]}
      >
        <View style={{ flex: 1, alignItems: 'flex-start', paddingStart: 22 }}>
          <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 13 }}>{t('bulk.save')}</Text>
        </View>
        <View style={{ flex: 1, alignItems: 'flex-end', paddingEnd: 22 }}>
          <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 13 }}>{t('bulk.dismiss')}</Text>
        </View>
      </Animated.View>

      <GestureDetector gesture={gesture} touchAction={webTouchAction}>
        <Animated.View
          {...cardTouchStartProps}
          style={[
            {
              backgroundColor: colors.surface,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: colors.border,
              padding: 16,
            },
            cardStyle,
          ]}
        >
          <SwipeCardHeader
            index={index}
            total={total}
            appliedFilters={set.appliedFilters}
            filterLabels={appliedFilters}
            canShowFilters={canShowFilters}
            showFilters={showFilters}
            counterProps={counterProps}
          />
          <SwipeCardNumbers numbers={set.numbers} strongNumber={set.strongNumber} />
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
});
