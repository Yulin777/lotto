import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
} from 'react-native-reanimated';
import { FilterToggle } from './filterToggle';

/* ------------------------------------------------------------------ */
/*  Custom draggable slider (gesture-handler based)                    */
/* ------------------------------------------------------------------ */

interface CustomSliderProps {
  value: number;
  onValueChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  label: string;
  minLabel?: string;
  maxLabel?: string;
}

function snap(raw: number, min: number, max: number, step?: number): number {
  let v = Math.max(min, Math.min(max, raw));
  if (step) {
    v = Math.round((v - min) / step) * step + min;
    // Fix floating-point drift
    const decimals = step < 1 ? Math.max(0, -Math.floor(Math.log10(step))) : 0;
    v = Number(v.toFixed(decimals));
  }
  return Math.max(min, Math.min(max, v));
}

function CustomSlider({
  value,
  onValueChange,
  min,
  max,
  step,
  disabled,
  label,
  minLabel,
  maxLabel,
}: CustomSliderProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const safeValue = Number.isFinite(value) ? value : min;
  const range = max - min;
  const percentage = range === 0 ? 0 : (safeValue - min) / range;
  const thumbLeft = useSharedValue(percentage);

  // Keep shared value in sync with prop
  React.useEffect(() => {
    thumbLeft.value = range === 0 ? 0 : (safeValue - min) / range;
  }, [safeValue, min, range, thumbLeft]);

  const emitChange = React.useCallback(
    (ratio: number) => {
      const raw = min + ratio * range;
      const snapped = snap(raw, min, max, step);
      if (Number.isFinite(snapped)) onValueChange(snapped);
    },
    [min, max, range, step, onValueChange],
  );

  const gesture = Gesture.Pan()
    .enabled(!disabled)
    .hitSlop({ top: 16, bottom: 16 })
    .onBegin((e) => {
      if (trackWidth === 0) return;
      const ratio = Math.max(0, Math.min(1, e.x / trackWidth));
      thumbLeft.value = ratio;
      runOnJS(emitChange)(ratio);
    })
    .onUpdate((e) => {
      if (trackWidth === 0) return;
      const ratio = Math.max(0, Math.min(1, e.x / trackWidth));
      thumbLeft.value = ratio;
      runOnJS(emitChange)(ratio);
    });

  const thumbStyle = useAnimatedStyle(() => ({
    left: trackWidth > 0 ? Math.max(0, Math.min(trackWidth - 20, thumbLeft.value * trackWidth - 10)) : 0,
  }));

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.min(100, thumbLeft.value * 100))}%` as unknown as number,
  }));

  return (
    <View style={{ gap: 4 }}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        {minLabel ? (
          <Text style={{ color: '#555', fontSize: 10 }}>{minLabel}</Text>
        ) : null}
        <Text
          style={{
            color: disabled ? '#555' : '#D1D5DB',
            fontSize: 11.5,
            fontWeight: '500',
            fontVariant: ['tabular-nums'],
            textAlign: 'center',
            flex: 1,
          }}
          accessibilityLabel={`${label} value ${formatValue(safeValue, step)}`}
        >
          {formatValue(safeValue, step)}
        </Text>
        {maxLabel ? (
          <Text style={{ color: '#555', fontSize: 10 }}>{maxLabel}</Text>
        ) : null}
      </View>
      <GestureDetector gesture={gesture}>
        <Animated.View
          style={{ height: 36, justifyContent: 'center' }}
          accessibilityRole="adjustable"
          accessibilityLabel={`${label} slider, current value ${formatValue(safeValue, step)}`}
        >
          <View
            onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
            style={{
              height: 4,
              borderRadius: 2,
              backgroundColor: '#3A3A4A',
              overflow: 'visible',
            }}
          >
            <Animated.View
              style={[
                {
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: disabled ? '#6B7280' : '#7C3AED',
                },
                fillStyle,
              ]}
            />
          </View>
          {trackWidth > 0 && (
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  backgroundColor: disabled ? '#6B7280' : 'white',
                  top: 8,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: 0.3,
                  shadowRadius: 2,
                  elevation: 3,
                },
                thumbStyle,
              ]}
            />
          )}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

function formatValue(value: number, step?: number): string {
  if (!Number.isFinite(value)) return '0';
  if (step && step >= 1) return String(Math.round(value));
  if (step) return value.toFixed(Math.max(0, -Math.floor(Math.log10(step))));
  return value.toFixed(2);
}

/* ------------------------------------------------------------------ */
/*  FilterSlider — toggle + single or dual slider                      */
/* ------------------------------------------------------------------ */

interface FilterSliderProps {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  label: string;
  // Single slider mode
  value?: number;
  onValueChange?: (value: number) => void;
  minimumValue?: number;
  maximumValue?: number;
  step?: number;
  minLabel?: string;
  maxLabel?: string;
  // Dual slider mode (Sum Zone)
  isDual?: boolean;
  minValue?: number;
  maxValue?: number;
  onMinChange?: (value: number) => void;
  onMaxChange?: (value: number) => void;
  dualMin?: number;
  dualMax?: number;
}

export function FilterSlider({
  enabled,
  onToggle,
  label,
  // Single
  value,
  onValueChange,
  minimumValue = 0,
  maximumValue = 1,
  step,
  minLabel,
  maxLabel,
  // Dual
  isDual,
  minValue,
  maxValue,
  onMinChange,
  onMaxChange,
  dualMin = 0,
  dualMax = 100,
}: FilterSliderProps) {
  const handleMinChange = (v: number) => {
    if (!onMinChange) return;
    const clamped = maxValue != null ? Math.min(v, maxValue) : v;
    onMinChange(clamped);
  };

  const handleMaxChange = (v: number) => {
    if (!onMaxChange) return;
    const clamped = minValue != null ? Math.max(v, minValue) : v;
    onMaxChange(clamped);
  };

  return (
    <View style={{ gap: 8 }}>
      <FilterToggle value={enabled} onToggle={onToggle} label={label} />

      {isDual ? (
        <View style={{ opacity: enabled ? 1 : 0.4, gap: 6 }}>
          <Text style={{ color: '#6B7280', fontSize: 10, fontWeight: '500' }}>Min</Text>
          <CustomSlider
            value={minValue ?? dualMin}
            onValueChange={handleMinChange}
            min={dualMin}
            max={dualMax}
            step={step ?? 1}
            disabled={!enabled}
            label={`${label} minimum`}
          />
          <Text style={{ color: '#6B7280', fontSize: 10, fontWeight: '500', marginTop: 2 }}>
            Max
          </Text>
          <CustomSlider
            value={maxValue ?? dualMax}
            onValueChange={handleMaxChange}
            min={dualMin}
            max={dualMax}
            step={step ?? 1}
            disabled={!enabled}
            label={`${label} maximum`}
          />
        </View>
      ) : (
        <View style={{ opacity: enabled ? 1 : 0.4 }}>
          <CustomSlider
            value={value ?? minimumValue}
            onValueChange={onValueChange ?? (() => {})}
            min={minimumValue}
            max={maximumValue}
            step={step}
            disabled={!enabled}
            label={label}
            minLabel={minLabel}
            maxLabel={maxLabel}
          />
        </View>
      )}
    </View>
  );
}
