import React, { useEffect, useMemo } from 'react';
import { View, Text, Dimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withDelay,
  runOnJS,
  useReducedMotion,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Sparkles } from 'lucide-react-native';
import type { FilteredSet } from '../types';
import { useTheme } from '@/lib/theme';

interface SwipeCardProps {
  set: FilteredSet;
  index: number;
  total: number;
  canSave?: boolean;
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
  onSave,
  onDismiss,
}: SwipeCardProps) {
  const { colors } = useTheme();
  const translateX = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  const THRESHOLD = 80;
  const SCREEN_WIDTH = Dimensions.get('window').width;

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
          translateX.value = e.translationX;
        })
        .onEnd((e) => {
          'worklet';
          if (e.translationX > THRESHOLD && canSave) {
            runOnJS(triggerHaptic)();
            translateX.value = withTiming(
              SCREEN_WIDTH,
              { duration: reduceMotion ? 0 : 200 },
              (finished) => {
                if (finished) runOnJS(onSave)();
              },
            );
          } else if (e.translationX < -THRESHOLD) {
            translateX.value = withTiming(
              -SCREEN_WIDTH,
              { duration: reduceMotion ? 0 : 200 },
              (finished) => {
                if (finished) runOnJS(onDismiss)();
              },
            );
          } else {
            translateX.value = withTiming(0, { duration: reduceMotion ? 0 : 150 });
          }
        }),
    [THRESHOLD, SCREEN_WIDTH, reduceMotion, canSave, translateX, onSave, onDismiss],
  );

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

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
    <View style={{ marginBottom: 10, borderRadius: 14, overflow: 'hidden' }}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
          },
          bgStyle,
        ]}
      >
        <View style={{ flex: 1, alignItems: 'flex-start', paddingStart: 22 }}>
          <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 13 }}>Save</Text>
        </View>
        <View style={{ flex: 1, alignItems: 'flex-end', paddingEnd: 22 }}>
          <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 13 }}>Dismiss</Text>
        </View>
      </Animated.View>

      <GestureDetector gesture={gesture}>
        <Animated.View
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
                {set.appliedFilters} filters
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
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
              accessibilityLabel={`Strong number ${set.strongNumber}`}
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
    </View>
  );
});
