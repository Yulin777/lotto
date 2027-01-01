import { useMemo } from 'react';
import { StyleSheet, View, type StyleProp } from 'react-native';
import { spacing } from '../tokens';
import { ROW_STYLE_CLAMP, type RowLayoutStyle } from './layoutStyle';
import { SliderTrack } from './SliderTrack';
import { Text } from './Text';
import { Toggle } from './Toggle';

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
  /**
   * Localized end captions and accessible names (the DS owns no
   * i18n, DS-8). Defaults are the adopted English strings; localized
   * callers pass their translations, as guruFilterCards does. The
   * name props receive the formatted display value, live during a
   * drag, for interpolation.
   */
  minLabel?: string;
  maxLabel?: string;
  minAccessibilityLabel?: string | ((formattedValue: string) => string);
  maxAccessibilityLabel?: string | ((formattedValue: string) => string);
  minValueAccessibilityLabel?: string | ((formattedValue: string) => string);
  maxValueAccessibilityLabel?: string | ((formattedValue: string) => string);
  testID?: string;
  /** Layout only; internal arrangement is owned — see layoutStyle.ts. */
  style?: StyleProp<RowLayoutStyle>;
}

/**
 * DS RangeSlider primitive (DS-8, #216): a filter toggle with a
 * min/max pair of sliders, adopted as-is from
 * features/sets/components/rangeSlider.tsx (#140/#102). The two
 * thumbs are clamped against each other, so callers do not repeat
 * that (#102). Adopted deltas, all token rounding: the tracks stack
 * gap 6 -> spacing.sm, and the Min/Max captions move from raw
 * 11/500 textSecondary to the caption step (12/500, secondary tone).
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
  minLabel = 'Min',
  maxLabel = 'Max',
  minAccessibilityLabel,
  maxAccessibilityLabel,
  minValueAccessibilityLabel,
  maxValueAccessibilityLabel,
  testID,
  style,
}: RangeSliderProps) {
  const handleMinChange = (v: number) => onMinChange(clampRangeMin(v, maxValue));
  const handleMaxChange = (v: number) => onMaxChange(clampRangeMax(v, minValue));

  const themed = useMemo(
    () =>
      StyleSheet.create({
        root: { ...ROW_STYLE_CLAMP, gap: spacing.sm, opacity: 1 },
        tracks: { opacity: enabled ? 1 : 0.4, gap: spacing.sm },
      }),
    [enabled],
  );

  return (
    <View testID={testID} style={[style, themed.root]}>
      <Toggle value={enabled} onToggle={onToggle} label={label} />
      <View style={themed.tracks} testID="range-slider-tracks">
        <Text variant="caption" tone="secondary">
          {minLabel}
        </Text>
        <SliderTrack
          value={minValue}
          onValueChange={handleMinChange}
          min={min}
          max={max}
          step={step}
          disabled={!enabled}
          accessibilityLabel={
            minAccessibilityLabel ??
            ((formatted) => `${label} minimum slider, current value ${formatted}`)
          }
          valueAccessibilityLabel={
            minValueAccessibilityLabel ?? ((formatted) => `${label} minimum value ${formatted}`)
          }
        />
        <Text variant="caption" tone="secondary">
          {maxLabel}
        </Text>
        <SliderTrack
          value={maxValue}
          onValueChange={handleMaxChange}
          min={min}
          max={max}
          step={step}
          disabled={!enabled}
          accessibilityLabel={
            maxAccessibilityLabel ??
            ((formatted) => `${label} maximum slider, current value ${formatted}`)
          }
          valueAccessibilityLabel={
            maxValueAccessibilityLabel ?? ((formatted) => `${label} maximum value ${formatted}`)
          }
        />
      </View>
    </View>
  );
}
