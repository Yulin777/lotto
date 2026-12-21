import React, { useState, useEffect } from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
  cancelAnimation,
  useReducedMotion,
} from 'react-native-reanimated';
import { Zap, Info } from 'lucide-react-native';

interface FilterCardProps {
  name: string;
  description: string;
  isActive: boolean;
  children: React.ReactNode;
}

const NEON_COLORS = [
  '#7C3AED', // violet
  '#3B82F6', // blue
  '#06B6D4', // cyan
  '#10B981', // emerald
  '#F59E0B', // amber
  '#EF4444', // red
  '#EC4899', // pink
  '#7C3AED', // back to violet
];

function interpolateColor(progress: number): string {
  'worklet';
  const segment = progress * (NEON_COLORS.length - 1);
  const i = Math.floor(segment);
  const t = segment - i;
  const from = NEON_COLORS[Math.min(i, NEON_COLORS.length - 1)];
  const to = NEON_COLORS[Math.min(i + 1, NEON_COLORS.length - 1)];

  const r1 = parseInt(from.slice(1, 3), 16);
  const g1 = parseInt(from.slice(3, 5), 16);
  const b1 = parseInt(from.slice(5, 7), 16);
  const r2 = parseInt(to.slice(1, 3), 16);
  const g2 = parseInt(to.slice(3, 5), 16);
  const b2 = parseInt(to.slice(5, 7), 16);

  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);

  return `rgb(${r},${g},${b})`;
}

function NeonBorder({ isActive }: { isActive: boolean }) {
  const progress = useSharedValue(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!isActive || reduceMotion) {
      cancelAnimation(progress);
      progress.value = 0;
      return;
    }
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration: 4000, easing: Easing.linear }),
      -1,
      false,
    );
  }, [isActive, reduceMotion, progress]);

  const borderStyle = useAnimatedStyle(() => {
    if (!isActive) return { borderColor: '#2D2D3A' };
    const color = interpolateColor(progress.value);
    return {
      borderColor: color,
      shadowColor: color,
      shadowOpacity: 0.4,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 0 },
    };
  });

  return borderStyle;
}

export function FilterCard({ name, description, isActive, children }: FilterCardProps) {
  const [showTooltip, setShowTooltip] = useState(false);
  const neonStyle = NeonBorder({ isActive });

  return (
    <Animated.View
      style={[
        {
          backgroundColor: '#1C1C24',
          borderRadius: 8,
          borderWidth: 1,
          borderColor: '#2D2D3A',
          paddingHorizontal: 14,
          paddingVertical: 10,
          gap: 6,
        },
        neonStyle,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 }}>
          {isActive && <Zap size={11} color="#7C3AED" fill="#7C3AED" />}
          <Text
            style={{
              color: isActive ? '#E0E0E8' : '#8B8B9A',
              fontSize: 13,
              fontWeight: '500',
              letterSpacing: 0.1,
            }}
          >
            {name}
          </Text>
        </View>
        <Pressable
          onPress={() => setShowTooltip((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={`Info about ${name}`}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{ padding: 2 }}
        >
          <Info size={13} color={showTooltip ? '#A78BFA' : '#555'} />
        </Pressable>
      </View>
      {showTooltip && (
        <Text
          style={{
            color: '#888',
            fontSize: 11.5,
            lineHeight: 16,
          }}
        >
          {description}
        </Text>
      )}
      {children}
    </Animated.View>
  );
}
