import React, { useEffect, useMemo } from 'react';
import { View, Text, Pressable, Dimensions, Platform, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withDelay,
  runOnJS,
  useReducedMotion,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Sparkles } from 'lucide-react-native';
import type { FilteredSet, FilterConfig } from '../types';
import { describeActiveFilters } from '../filterSummary';
import { useTranslation } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { AppliedFiltersList, useFilterDetails } from './filterDetails';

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

function triggerHaptic() {
  try {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)?.catch?.(() => {});
  } catch {}
}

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
  const translateX = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  const measuredHeight = useSharedValue(0);
  const collapseProgress = useSharedValue(1);
  const isCollapsing = useSharedValue(false);
  const isDismissed = useSharedValue(false);
  const appliedFilters = useMemo(() => describeActiveFilters(filterConfig, t), [filterConfig, t]);
  const canShowFilters = appliedFilters.length > 0;
  const { showFilters, counterProps, cardTouchStartProps } = useFilterDetails();

  const handleLayout = (e: LayoutChangeEvent) => {
    // Only record the natural height while the card is not collapsing.
    if (!isCollapsing.value) {
      measuredHeight.value = e.nativeEvent.layout.height;
    }
  };
  const THRESHOLD = 80;
  const SCREEN_WIDTH = Dimensions.get('window').width;
  // Web only: gesture-handler sets `touch-action: none` on the card by default, which
  // stops the browser from scrolling the page when a touch starts on a card.
  // `pan-y` lets the browser handle vertical pans (page scroll) while horizontal
  // pans still reach the swipe gesture. Native ignores this prop.
  const webTouchAction = Platform.OS === 'web' ? 'pan-y' : undefined;

  useEffect(() => {
    if (index !== 0 || reduceMotion) return;
    translateX.value = withDelay(
      600,
      withSequence(
        withTiming(26, { duration: 280 }),
        withTiming(-16, { duration: 220 }),
        withTiming(0, { duration: 180 }),
      ),
    );
  }, [index, reduceMotion, translateX]);

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-12, 12])
        .onUpdate((e) => {
          'worklet';
          if (isDismissed.value) return;
          translateX.value = e.translationX;
        })
        .onEnd((e) => {
          'worklet';
          if (isDismissed.value) return;
          if (e.translationX > THRESHOLD && canSave) {
            isDismissed.value = true;
            runOnJS(triggerHaptic)();
            translateX.value = withTiming(
              SCREEN_WIDTH,
              { duration: reduceMotion ? 0 : 200 },
              (finished) => {
                if (!finished) return;
                if (reduceMotion || measuredHeight.value <= 0) {
                  runOnJS(onSave)();
                  return;
                }
                isCollapsing.value = true;
                collapseProgress.value = withTiming(
                  0,
                  { duration: 200, easing: Easing.out(Easing.cubic) },
                  (collapseFinished) => {
                    if (collapseFinished) runOnJS(onSave)();
                  },
                );
              },
            );
          } else if (e.translationX < -THRESHOLD) {
            isDismissed.value = true;
            translateX.value = withTiming(
              -SCREEN_WIDTH,
              { duration: reduceMotion ? 0 : 200 },
              (finished) => {
                if (!finished) return;
                if (reduceMotion || measuredHeight.value <= 0) {
                  runOnJS(onDismiss)();
                  return;
                }
                isCollapsing.value = true;
                collapseProgress.value = withTiming(
                  0,
                  { duration: 200, easing: Easing.out(Easing.cubic) },
                  (collapseFinished) => {
                    if (collapseFinished) runOnJS(onDismiss)();
                  },
                );
              },
            );
          } else {
            translateX.value = withTiming(0, { duration: reduceMotion ? 0 : 150 });
          }
        }),
    [
      THRESHOLD,
      SCREEN_WIDTH,
      reduceMotion,
      canSave,
      translateX,
      onSave,
      onDismiss,
      isDismissed,
      isCollapsing,
      measuredHeight,
      collapseProgress,
    ],
  );

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const containerStyle = useAnimatedStyle(() => {
    if (!isCollapsing.value) {
      return { marginBottom: 10, opacity: 1 };
    }
    return {
      height: measuredHeight.value * collapseProgress.value,
      marginBottom: 10 * collapseProgress.value,
      opacity: collapseProgress.value,
    };
  });

  const successColor = colors.success;
  const dangerColor = colors.danger;

  const bgStyle = useAnimatedStyle(() => ({
    backgroundColor:
      translateX.value > 0
        ? successColor
        : translateX.value < 0
          ? dangerColor
          : 'transparent',
  }));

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
                accessibilityLabel={t('bulk.filtersCount', { count: set.appliedFilters })}
                accessibilityState={{ expanded: showFilters }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                <Sparkles size={12} color={colors.accent} />
                <Text
                  style={{
                    color: showFilters ? colors.text : colors.textSecondary,
                    fontSize: 12,
                    fontWeight: '500',
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {t('bulk.filtersCount', { count: set.appliedFilters })}
                </Text>
              </Pressable>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Sparkles size={12} color={colors.accent} />
                <Text
                  style={{
                    color: colors.textSecondary,
                    fontSize: 12,
                    fontWeight: '500',
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {t('bulk.filtersCount', { count: set.appliedFilters })}
                </Text>
              </View>
            )}
          </View>

          {showFilters && canShowFilters && (
            <AppliedFiltersList labels={appliedFilters} testID="swipe-card-filters" />
          )}

          <View style={{ flexDirection: 'row', direction: 'ltr', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {set.numbers.map((n) => (
              <View
                key={n}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceSecondary,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    color: colors.text,
                    fontVariant: ['tabular-nums'],
                    fontWeight: '600',
                    fontSize: 14,
                  }}
                >
                  {n}
                </Text>
              </View>
            ))}
            <View
              accessible
              accessibilityLabel={t('common.strongNumberA11y', { number: set.strongNumber })}
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: colors.strong,
                alignItems: 'center',
                justifyContent: 'center',
                marginStart: 6,
              }}
            >
              <Text
                style={{
                  color: colors.strongText,
                  fontVariant: ['tabular-nums'],
                  fontWeight: '600',
                  fontSize: 14,
                }}
              >
                {set.strongNumber}
              </Text>
            </View>
          </View>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
});
