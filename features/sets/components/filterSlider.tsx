import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { FilterToggle } from './filterToggle';

/* ------------------------------------------------------------------ */
/*  Custom tap-to-set slider (no external dependency)                  */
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
  const range = max - min;
  const percentage = range === 0 ? 0 : (value - min) / range;
  const thumbPixel = trackWidth > 0 ? percentage * trackWidth - 12 : 0;

  const handlePress = (e: { nativeEvent: { locationX: number } }) => {
    if (disabled || trackWidth === 0) return;
    const x = e.nativeEvent.locationX;
    const ratio = Math.max(0, Math.min(1, x / trackWidth));
    let newValue = min + ratio * range;
    if (step) {
      newValue = Math.round(newValue / step) * step;
    }
    // Clamp
    newValue = Math.max(min, Math.min(max, newValue));
    onValueChange(newValue);
  };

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
          <Text style={{ color: '#6B7280', fontSize: 11 }}>{minLabel}</Text>
        ) : null}
        <Text
          style={{
            color: disabled ? '#6B7280' : '#F0F0F5',
            fontSize: 13,
            fontWeight: '600',
            textAlign: 'center',
            flex: 1,
          }}
          accessibilityLabel={`${label} value ${formatValue(value, step)}`}
        >
          {formatValue(value, step)}
        </Text>
        {maxLabel ? (
          <Text style={{ color: '#6B7280', fontSize: 11 }}>{maxLabel}</Text>
        ) : null}
      </View>
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={`${label} slider, current value ${formatValue(value, step)}`}
        style={{ height: 44, justifyContent: 'center' }}
        disabled={disabled}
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
          <View
            style={{
              height: 4,
              borderRadius: 2,
              backgroundColor: disabled ? '#6B7280' : '#7C3AED',
              width: `${Math.max(0, Math.min(100, percentage * 100))}%` as unknown as number,
            }}
          />
        </View>
        {trackWidth > 0 && (
          <View
            style={{
              position: 'absolute',
              left: Math.max(0, Math.min(trackWidth - 24, thumbPixel)),
              width: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: disabled ? '#6B7280' : 'white',
              top: 10,
              // Subtle shadow for depth
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.3,
              shadowRadius: 2,
              elevation: 3,
            }}
          />
        )}
      </Pressable>
    </View>
  );
}

function formatValue(value: number, step?: number): string {
  if (step && step >= 1) return String(Math.round(value));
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
    // Clamp: min can't exceed current max
    const clamped = maxValue != null ? Math.min(v, maxValue) : v;
    onMinChange(clamped);
  };

  const handleMaxChange = (v: number) => {
    if (!onMaxChange) return;
    // Clamp: max can't go below current min
    const clamped = minValue != null ? Math.max(v, minValue) : v;
    onMaxChange(clamped);
  };

  return (
    <View style={{ gap: 12 }}>
      <FilterToggle value={enabled} onToggle={onToggle} label={label} />

      {isDual ? (
        <View style={{ opacity: enabled ? 1 : 0.4, gap: 8 }}>
          <Text style={{ color: '#9CA3AF', fontSize: 12, fontWeight: '500' }}>Min</Text>
          <CustomSlider
            value={minValue ?? dualMin}
            onValueChange={handleMinChange}
            min={dualMin}
            max={dualMax}
            step={step ?? 1}
            disabled={!enabled}
            label={`${label} minimum`}
          />
          <Text style={{ color: '#9CA3AF', fontSize: 12, fontWeight: '500', marginTop: 4 }}>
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
