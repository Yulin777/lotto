import React, { useEffect } from 'react';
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
import { Zap } from 'lucide-react-native';
import type { FilteredSet } from '../types';

interface SwipeCardProps {
  set: FilteredSet;
  index: number;
  total: number;
  onSave: () => void;
  onDismiss: () => void;
}

function triggerHaptic() {
  try {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {}
}

export const SwipeCard = React.memo(function SwipeCard({
  set,
  index,
  total,
  onSave,
  onDismiss,
}: SwipeCardProps) {
  const translateX = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  const THRESHOLD = 80;
  const SCREEN_WIDTH = Dimensions.get('window').width;

  // Peek animation on first card to hint that swiping is possible
  useEffect(() => {
    if (index !== 0 || reduceMotion) return;
    translateX.value = withDelay(
      600,
      withSequence(
        withTiming(30, { duration: 300 }),
        withTiming(-20, { duration: 250 }),
        withTiming(0, { duration: 200 }),
      ),
    );
  }, [index, reduceMotion, translateX]);

  const gesture = Gesture.Pan()
    .onUpdate((e) => {
      translateX.value = e.translationX;
    })
    .onEnd((e) => {
      if (e.translationX > THRESHOLD) {
        runOnJS(triggerHaptic)();
        translateX.value = withTiming(
          SCREEN_WIDTH,
          { duration: reduceMotion ? 0 : 200 },
          () => {
            runOnJS(onSave)();
          },
        );
      } else if (e.translationX < -THRESHOLD) {
        translateX.value = withTiming(
          -SCREEN_WIDTH,
          { duration: reduceMotion ? 0 : 200 },
          () => {
            runOnJS(onDismiss)();
          },
        );
      } else {
        translateX.value = withTiming(0, { duration: reduceMotion ? 0 : 150 });
      }
    });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const bgStyle = useAnimatedStyle(() => ({
    backgroundColor:
      translateX.value > 0
        ? '#22C55E'
        : translateX.value < 0
          ? '#DC2626'
          : 'transparent',
  }));

  return (
    <View style={{ marginBottom: 12, borderRadius: 12, overflow: 'hidden' }}>
      {/* Background revealed during swipe */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
          },
          bgStyle,
        ]}
      >
        <View
          style={{
            flex: 1,
            alignItems: 'flex-start',
            paddingStart: 24,
          }}
        >
          <Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>
            Save
          </Text>
        </View>
        <View
          style={{
            flex: 1,
            alignItems: 'flex-end',
            paddingEnd: 24,
          }}
        >
          <Text style={{ color: 'white', fontWeight: '600', fontSize: 14 }}>
            Dismiss
          </Text>
        </View>
      </Animated.View>

      {/* Card */}
      <GestureDetector gesture={gesture}>
        <Animated.View
          style={[
            {
              backgroundColor: '#1C1C24',
              borderRadius: 12,
              borderWidth: 1,
              borderColor: '#2D2D3A',
              padding: 16,
            },
            cardStyle,
          ]}
        >
          {/* Index + star count */}
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              marginBottom: 8,
            }}
          >
            <Text
              style={{ color: '#9CA3AF', fontSize: 12, fontWeight: '500' }}
            >
              {index + 1} / {total}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Zap size={12} color="#F59E0B" fill="#F59E0B" />
              <Text style={{ color: '#F59E0B', fontSize: 12 }}>
                {set.appliedFilters}
              </Text>
            </View>
          </View>

          {/* Numbers */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {set.numbers.map((n) => (
              <View
                key={n}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  borderWidth: 1,
                  borderColor: '#2D2D3A',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    color: '#F0F0F5',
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
                backgroundColor: '#F59E0B',
                alignItems: 'center',
                justifyContent: 'center',
                marginStart: 8,
              }}
            >
              <Text
                style={{
                  color: 'white',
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
