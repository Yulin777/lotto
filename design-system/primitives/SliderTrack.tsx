// Gesture core for the adopted filter sliders (DS-8, #216): Slider/
// RangeSlider compose it; it owns the pan gesture, snapping and value
// formatting. Adopted as-is from customSlider.tsx (#102/#140) — API
// and gesture unchanged; theme/i18n reads became DS theme + injected
// labels, and the adjustable role gained accessibilityValue +
// increment/decrement actions so it can actually be adjusted.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../tokens';
import { ROW_STYLE_CLAMP, type RowLayoutStyle } from './layoutStyle';
import { formatValue, snapWorklet } from './sliderMath';

export interface SliderTrackProps {
  value: number;
  onValueChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  /** Accessible name of the adjustable control. A function receives
   * the formatted display value (live during a drag, as adopted) so
   * the caller can interpolate it into a localized string:
   * e.g. (v) => `Hot / Cold slider, current value ${v}`. */
  accessibilityLabel: string | ((formattedValue: string) => string);
  /** Accessible name of the value readout, same contract. */
  valueAccessibilityLabel: string | ((formattedValue: string) => string);
  minLabel?: string;
  maxLabel?: string;
  testID?: string;
  /** Layout only; track geometry is owned — see layoutStyle.ts. */
  style?: StyleProp<RowLayoutStyle>;
}

// Adopted geometry: no token scale covers a 4pt track / 18pt thumb,
// so the values are named here. The 34pt hit area plus the gesture's
// 16pt vertical hitSlop gives a 66pt-tall target.
const TRACK_HEIGHT = 4;
const THUMB_SIZE = 18;
const HIT_AREA_HEIGHT = 34;
const GESTURE_HIT_SLOP = { top: 16, bottom: 16 } as const;

/**
 * One slider thumb on a track. Internal composition piece of
 * Slider/RangeSlider — not exported from the barrel; app code uses
 * those two. The track is forced LTR in both directions (adopted:
 * value increases toward the physical right, matching the number
 * readout and the guru cards' min/max labels).
 */
export function SliderTrack({
  value,
  onValueChange,
  min,
  max,
  step,
  disabled,
  accessibilityLabel,
  valueAccessibilityLabel,
  minLabel,
  maxLabel,
  testID,
  style,
}: SliderTrackProps) {
  const theme = useTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  // Clamp at the source (snapWorklet without a step): an out-of-range
  // prop must not put readout/name/now outside [min, max] (R1).
  const safeValue = snapWorklet(value, min, max);
  const range = max - min;
  const percentage = range === 0 ? 0 : (safeValue - min) / range;

  const [displayValue, setDisplayValue] = useState(safeValue);

  const trackWidthSV = useSharedValue(0);
  const thumbLeft = useSharedValue(percentage);
  const isDragging = useSharedValue(false);
  const lastEmitted = useSharedValue(safeValue);
  const pendingCommit = useSharedValue(safeValue);

  // Keep the latest callback without recreating the gesture; assigned in an
  // effect rather than during render (#97).
  const onValueChangeRef = React.useRef(onValueChange);
  React.useEffect(() => {
    onValueChangeRef.current = onValueChange;
  }, [onValueChange]);

  useEffect(() => {
    if (isDragging.value) return;
    thumbLeft.value = range === 0 ? 0 : (safeValue - min) / range;
    lastEmitted.value = safeValue;
    setDisplayValue(safeValue);
  }, [safeValue, min, range, thumbLeft, isDragging, lastEmitted]);

  const updateDisplay = useCallback((v: number) => {
    setDisplayValue(v);
  }, []);

  const commit = useCallback((v: number) => {
    if (Number.isFinite(v)) onValueChangeRef.current(v);
  }, []);

  const gesture = useMemo(() => {
    const applyX = (x: number) => {
      'worklet';
      const w = trackWidthSV.value;
      if (w <= 0) return;
      const ratio = Math.max(0, Math.min(1, x / w));
      thumbLeft.value = ratio;
      const snapped = snapWorklet(min + ratio * range, min, max, step);
      pendingCommit.value = snapped;
      if (snapped !== lastEmitted.value) {
        lastEmitted.value = snapped;
        runOnJS(updateDisplay)(snapped);
      }
    };

    const finish = () => {
      'worklet';
      if (!isDragging.value) return;
      isDragging.value = false;
      runOnJS(commit)(pendingCommit.value);
    };

    return Gesture.Pan()
      .enabled(!disabled)
      .minDistance(0)
      .activeOffsetX([-4, 4])
      .hitSlop(GESTURE_HIT_SLOP)
      .onBegin((e) => {
        'worklet';
        isDragging.value = true;
        applyX(e.x);
      })
      .onUpdate((e) => {
        'worklet';
        applyX(e.x);
      })
      .onEnd(() => {
        'worklet';
        finish();
      })
      .onFinalize(() => {
        'worklet';
        finish();
      });
  }, [
    disabled,
    min,
    max,
    range,
    step,
    trackWidthSV,
    thumbLeft,
    isDragging,
    lastEmitted,
    pendingCommit,
    updateDisplay,
    commit,
  ]);

  const thumbStyle = useAnimatedStyle(() => {
    const w = trackWidthSV.value;
    return {
      // rtl-allow -- slider track is forced LTR (direction ltr)
      left: w > 0 ? Math.max(0, Math.min(w - THUMB_SIZE, thumbLeft.value * w - THUMB_SIZE / 2)) : 0,
    };
  });

  const fillStyle = useAnimatedStyle(() => ({
    width: (Math.max(0, Math.min(100, thumbLeft.value * 100)) + '%') as unknown as number,
  }));

  // Screen-reader adjustment: one step, or a tenth of the range when
  // the slider is continuous. Snapped through the same worklet the
  // gesture uses, so the two paths cannot disagree.
  const adjustBy = (direction: 1 | -1) => {
    if (disabled) return;
    const delta = step !== undefined && step > 0 ? step : range / 10;
    commit(snapWorklet(safeValue + direction * delta, min, max, step));
  };

  const themed = useMemo(
    () =>
      StyleSheet.create({
        root: {
          ...ROW_STYLE_CLAMP,
          gap: spacing.xs,
          direction: 'ltr',
          opacity: 1,
        },
        // Raw RN Text, not DS Text: the readout needs tabular-nums
        // (DS Text clamps fontVariant, DS-5 finding) at the caption
        // step; sizes still come from the typography tokens.
        endLabel: {
          color: theme.colors.textSecondary,
          fontSize: theme.typography.overline.fontSize,
          lineHeight: theme.typography.overline.lineHeight,
        },
        value: {
          color: disabled ? theme.colors.textSecondary : theme.colors.text,
          fontSize: theme.typography.caption.fontSize,
          lineHeight: theme.typography.caption.lineHeight,
          fontWeight: '600',
          fontVariant: ['tabular-nums'],
          textAlign: 'center',
          flex: 1,
        },
        track: {
          height: TRACK_HEIGHT,
          borderRadius: radius.pill,
          backgroundColor: theme.colors.border,
          overflow: 'visible',
        },
        fill: {
          height: TRACK_HEIGHT,
          borderRadius: radius.pill,
          backgroundColor: disabled ? theme.colors.textMuted : theme.colors.primary,
        },
        thumb: {
          position: 'absolute',
          width: THUMB_SIZE,
          height: THUMB_SIZE,
          borderRadius: radius.pill,
          backgroundColor: disabled ? theme.colors.textMuted : theme.colors.surface,
          borderWidth: 2,
          borderColor: disabled ? theme.colors.textMuted : theme.colors.primary,
          top: (HIT_AREA_HEIGHT - THUMB_SIZE) / 2,
        },
      }),
    [theme, disabled],
  );

  return (
    <View testID={testID} style={[style, themed.root]}>
      <View style={styles.readoutRow}>
        {minLabel ? <Text style={themed.endLabel}>{minLabel}</Text> : null}
        <Text style={themed.value} accessibilityLabel={resolveLabel(valueAccessibilityLabel, formatValue(displayValue, step))}>
          {formatValue(displayValue, step)}
        </Text>
        {maxLabel ? <Text style={themed.endLabel}>{maxLabel}</Text> : null}
      </View>
      <GestureDetector gesture={gesture}>
        <Animated.View
          style={styles.hitArea}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={resolveLabel(accessibilityLabel, formatValue(displayValue, step))}
          accessibilityValue={{
            min,
            max,
            // Live display value, as `text`/name — mid-drag the prop
            // lags the thumb; clamped inside [min, max] (R1).
            now: snapWorklet(displayValue, min, max),
            text: formatValue(displayValue, step),
          }}
          accessibilityState={{ disabled: disabled ?? false }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(event) => {
            if (event.nativeEvent.actionName === 'increment') adjustBy(1);
            if (event.nativeEvent.actionName === 'decrement') adjustBy(-1);
          }}
        >
          <View
            testID={testID ? `${testID}-track` : undefined}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              trackWidthSV.value = w;
              setTrackWidth(w);
            }}
            style={themed.track}
          >
            <Animated.View testID={testID ? `${testID}-fill` : undefined} style={[themed.fill, fillStyle]} />
          </View>
          {trackWidth > 0 && (
            <Animated.View testID={testID ? `${testID}-thumb` : undefined} style={[themed.thumb, thumbStyle]} />
          )}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

function resolveLabel(label: string | ((v: string) => string), formattedValue: string): string {
  return typeof label === 'function' ? label(formattedValue) : label;
}

const styles = StyleSheet.create({
  readoutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hitArea: { height: HIT_AREA_HEIGHT, justifyContent: 'center' },
});
