import { useMemo } from 'react';
import { StyleSheet, View, type StyleProp } from 'react-native';
import { spacing } from '../tokens';
import { ROW_STYLE_CLAMP, type RowLayoutStyle } from './layoutStyle';
import { SliderTrack } from './SliderTrack';
import { Toggle } from './Toggle';

export interface SliderProps {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  label: string;
  // Required: a slider without a value and a change handler is a dead control,
  // and the optional pair let one render that way (#102 review).
  value: number;
  onValueChange: (value: number) => void;
  minimumValue?: number;
  maximumValue?: number;
  step?: number;
  minLabel?: string;
  maxLabel?: string;
  /**
   * Localized accessible names, value already interpolated by the
   * caller (the DS owns no i18n, DS-8). Defaults are the adopted
   * English strings; localized callers pass their translations, as
   * guruFilterCards does.
   */
  accessibilityLabel?: string | ((formattedValue: string) => string);
  valueAccessibilityLabel?: string | ((formattedValue: string) => string);
  testID?: string;
  /** Layout only; internal arrangement is owned — see layoutStyle.ts. */
  style?: StyleProp<RowLayoutStyle>;
}

/**
 * DS Slider primitive (DS-8, #216): a filter toggle with one slider
 * under it, adopted as-is from features/sets/components/slider.tsx
 * (#140/#102) — same API, same dim-when-off behavior (track wrapper
 * at 0.4 opacity, gesture disabled). For a min/max pair use
 * `RangeSlider`; neither component takes a mode flag (#102).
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
  accessibilityLabel,
  valueAccessibilityLabel,
  testID,
  style,
}: SliderProps) {
  const themed = useMemo(
    () =>
      StyleSheet.create({
        root: { ...ROW_STYLE_CLAMP, gap: spacing.sm, opacity: 1 },
        track: { opacity: enabled ? 1 : 0.4 },
      }),
    [enabled],
  );
  return (
    <View testID={testID} style={[style, themed.root]}>
      <Toggle value={enabled} onToggle={onToggle} label={label} />
      <View style={themed.track} testID="slider-track">
        <SliderTrack
          value={value}
          onValueChange={(v) => onValueChange?.(v)}
          min={minimumValue}
          max={maximumValue}
          step={step}
          disabled={!enabled}
          accessibilityLabel={
            accessibilityLabel ?? ((formatted) => `${label} slider, current value ${formatted}`)
          }
          valueAccessibilityLabel={
            valueAccessibilityLabel ?? ((formatted) => `${label} value ${formatted}`)
          }
          minLabel={minLabel}
          maxLabel={maxLabel}
        />
      </View>
    </View>
  );
}
