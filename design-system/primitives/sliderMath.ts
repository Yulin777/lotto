/**
 * Slider value math (DS-8, #216): snapping and formatting, adopted
 * unchanged from the #102 gesture core. Split from SliderTrack.tsx
 * for the 300-line limit; the worklet runs on the UI thread during
 * a drag and on the JS thread for accessibility actions, so both
 * paths snap identically.
 */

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

export function formatValue(value: number, step?: number): string {
  if (!Number.isFinite(value)) return '0';
  if (step && step >= 1) return String(Math.round(value));
  if (step) return value.toFixed(Math.max(0, -Math.floor(Math.log10(step))));
  return value.toFixed(2);
}

