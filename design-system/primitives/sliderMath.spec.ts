import { formatValue, snapWorklet } from './sliderMath';

// Traveled from features/sets/components/customSlider.spec.ts (DS-8):
// the snap/format contract is adopted unchanged.
describe('SliderTrack snapWorklet & formatValue', () => {
  it('clamps raw values to [min, max]', () => {
    expect(snapWorklet(-10, 0, 100, 5)).toBe(0);
    expect(snapWorklet(150, 0, 100, 5)).toBe(100);
  });

  it('snaps integer steps cleanly', () => {
    expect(snapWorklet(12.4, 0, 100, 5)).toBe(10);
    expect(snapWorklet(12.6, 0, 100, 5)).toBe(15);
    expect(snapWorklet(117.4, 60, 180, 1)).toBe(117);
  });

  it('snaps fractional steps without floating-point drift', () => {
    expect(snapWorklet(0.14, 0, 1, 0.05)).toBe(0.15);
    expect(snapWorklet(0.300000000004, 0, 1, 0.1)).toBe(0.3);
    expect(snapWorklet(0.876, 0, 1, 0.05)).toBe(0.9);
  });

  it('handles missing, zero, or non-finite inputs safely', () => {
    expect(snapWorklet(42.3, 0, 100)).toBe(42.3);
    expect(snapWorklet(42.3, 0, 100, 0)).toBe(42.3);
    expect(snapWorklet(Number.NaN, 10, 50, 5)).toBe(10);
    expect(snapWorklet(Number.POSITIVE_INFINITY, 10, 50, 5)).toBe(10);
    expect(snapWorklet(25, 25, 25, 1)).toBe(25);
  });

  it('formats values cleanly based on step precision', () => {
    expect(formatValue(120, 1)).toBe('120');
    expect(formatValue(0.35, 0.05)).toBe('0.35');
    expect(formatValue(0.5, 0.1)).toBe('0.5');
    expect(formatValue(Number.NaN, 1)).toBe('0');
  });
});

