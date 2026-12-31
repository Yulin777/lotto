import { useTranslation } from '@/lib/i18n';
import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { View, Text } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
} from 'react-native-reanimated';
import { FilterToggle } from './filterToggle';
import { useTheme } from '@/lib/theme';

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

export function snapWorklet(raw: number, min: number, max: number, step?: number): number {
  'worklet';
  const safeRaw = Number.isFinite(raw) ? raw : min;
  let v = Math.max(min, Math.min(max, safeRaw));
  if (step !== undefined && step > 0) {
    v = Math.round((v - min) / step) * step + min;
    const decimals = step < 1 ? Math.max(0, -Math.floor(Math.log10(step))) : 0;
    const factor = Math.pow(10, decimals);
    v = Math.round(v * factor) / factor;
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
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [trackWidth, setTrackWidth] = useState(0);
  const safeValue = Number.isFinite(value) ? value : min;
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
      .hitSlop({ top: 16, bottom: 16 })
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
      // eslint-disable-next-line lotto/no-physical-direction -- slider track is forced LTR (direction ltr)
      left: w > 0 ? Math.max(0, Math.min(w - 18, thumbLeft.value * w - 9)) : 0,
    };
  });

  const fillStyle = useAnimatedStyle(() => ({
    width: (Math.max(0, Math.min(100, thumbLeft.value * 100)) + '%') as unknown as number,
  }));

  return (
    <View style={{ gap: 4, direction: 'ltr' }}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        {minLabel ? (
          <Text style={{ color: colors.textMuted, fontSize: 11 }}>{minLabel}</Text>
        ) : null}
        <Text
          style={{
            color: disabled ? colors.textMuted : colors.text,
            fontSize: 12,
            fontWeight: '600',
            fontVariant: ['tabular-nums'],
            textAlign: 'center',
            flex: 1,
          }}
          accessibilityLabel={t('guru.sliderValueA11y', { label, value: formatValue(displayValue, step) })}
        >
          {formatValue(displayValue, step)}
        </Text>
        {maxLabel ? (
          <Text style={{ color: colors.textMuted, fontSize: 11 }}>{maxLabel}</Text>
        ) : null}
      </View>
      <GestureDetector gesture={gesture}>
        <Animated.View
          style={{ height: 34, justifyContent: 'center' }}
          accessibilityRole="adjustable"
          accessibilityLabel={t('guru.sliderA11y', { label, value: formatValue(displayValue, step) })}
        >
          <View
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              trackWidthSV.value = w;
              setTrackWidth(w);
            }}
            style={{
              height: 4,
              borderRadius: 2,
              backgroundColor: colors.border,
              overflow: 'visible',
            }}
          >
            <Animated.View
              style={[
                {
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: disabled ? colors.textMuted : colors.primary,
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
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                  backgroundColor: disabled ? colors.textMuted : colors.surface,
                  borderWidth: 2,
                  borderColor: disabled ? colors.textMuted : colors.primary,
                  top: 8,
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

export function formatValue(value: number, step?: number): string {
  if (!Number.isFinite(value)) return '0';
  if (step && step >= 1) return String(Math.round(value));
  if (step) return value.toFixed(Math.max(0, -Math.floor(Math.log10(step))));
  return value.toFixed(2);
}

interface FilterSliderProps {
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
  value,
  onValueChange,
  minimumValue = 0,
  maximumValue = 1,
  step,
  minLabel,
  maxLabel,
  isDual,
  minValue,
  maxValue,
  onMinChange,
  onMaxChange,
  dualMin = 0,
  dualMax = 100,
}: FilterSliderProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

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
          <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '500' }}>{t('guru.min')}</Text>
          <CustomSlider
            value={minValue ?? dualMin}
            onValueChange={handleMinChange}
            min={dualMin}
            max={dualMax}
            step={step}
            disabled={!enabled}
            label={t('guru.minimumA11y', { label })}
          />
          <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '500' }}>{t('guru.max')}</Text>
          <CustomSlider
            value={maxValue ?? dualMax}
            onValueChange={handleMaxChange}
            min={dualMin}
            max={dualMax}
            step={step}
            disabled={!enabled}
            label={t('guru.maximumA11y', { label })}
          />
        </View>
      ) : (
        <View style={{ opacity: enabled ? 1 : 0.4 }}>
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
      )}
    </View>
  );
}
