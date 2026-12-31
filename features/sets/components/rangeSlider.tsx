import React from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from '@/lib/i18n';
import { FilterToggle } from './filterToggle';
import { CustomSlider } from './customSlider';
import { useTheme } from '@/lib/theme';

/** The min thumb never crosses the max thumb, and the max thumb never crosses the min. */
export function clampRangeMin(value: number, maxValue?: number): number {
  return maxValue != null ? Math.min(value, maxValue) : value;
}

export function clampRangeMax(value: number, minValue?: number): number {
  return minValue != null ? Math.max(value, minValue) : value;
}

export interface RangeSliderProps {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  label: string;
  minValue: number;
  maxValue: number;
  onMinChange: (value: number) => void;
  onMaxChange: (value: number) => void;
  /** Ends of the slider scale, not the current selection. */
  min?: number;
  max?: number;
  step?: number;
}

/**
 * A filter toggle with a min/max pair of sliders. The two thumbs are clamped
 * against each other, so callers do not repeat that (#102).
 */
export function RangeSlider({
  enabled,
  onToggle,
  label,
  minValue,
  maxValue,
  onMinChange,
  onMaxChange,
  min = 0,
  max = 100,
  step,
}: RangeSliderProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  const handleMinChange = (v: number) => onMinChange(clampRangeMin(v, maxValue));
  const handleMaxChange = (v: number) => onMaxChange(clampRangeMax(v, minValue));

  return (
    <View style={{ gap: 8 }}>
      <FilterToggle value={enabled} onToggle={onToggle} label={label} />
      <View style={{ opacity: enabled ? 1 : 0.4, gap: 6 }} testID="range-slider-tracks">
        <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '500' }}>
          {t('guru.min')}
        </Text>
        <CustomSlider
          value={minValue}
          onValueChange={handleMinChange}
          min={min}
          max={max}
          step={step}
          disabled={!enabled}
          label={t('guru.minimumA11y', { label })}
        />
        <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '500' }}>
          {t('guru.max')}
        </Text>
        <CustomSlider
          value={maxValue}
          onValueChange={handleMaxChange}
          min={min}
          max={max}
          step={step}
          disabled={!enabled}
          label={t('guru.maximumA11y', { label })}
        />
      </View>
    </View>
  );
}
