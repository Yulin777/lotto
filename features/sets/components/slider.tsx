import React from 'react';
import { View } from 'react-native';
import { FilterToggle } from './filterToggle';
import { CustomSlider } from './customSlider';

export interface SliderProps {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  label: string;
  value?: number;
  onValueChange?: (value: number) => void;
  minimumValue?: number;
  maximumValue?: number;
  step?: number;
  minLabel?: string;
  maxLabel?: string;
}

/**
 * A filter toggle with one slider under it. For a min/max pair use `RangeSlider`;
 * neither component takes a mode flag (#102).
 */
export function Slider({
  enabled,
  onToggle,
  label,
  value,
  onValueChange,
  minimumValue = 0,
  maximumValue = 1,
  step,
  minLabel,
  maxLabel,
}: SliderProps) {
  return (
    <View style={{ gap: 8 }}>
      <FilterToggle value={enabled} onToggle={onToggle} label={label} />
      <View style={{ opacity: enabled ? 1 : 0.4 }} testID="slider-track">
        <CustomSlider
          value={value ?? minimumValue}
          onValueChange={(v) => onValueChange?.(v)}
          min={minimumValue}
          max={maximumValue}
          step={step}
          disabled={!enabled}
          label={label}
          minLabel={minLabel}
          maxLabel={maxLabel}
        />
      </View>
    </View>
  );
}
