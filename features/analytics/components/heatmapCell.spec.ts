import { getHeatmapColor } from './heatmapCell';
import { darkColors, lightColors } from '@/lib/theme';

describe('getHeatmapColor (#104)', () => {
  it('uses the theme heat tokens for the hottest and coldest buckets', () => {
    expect(getHeatmapColor(0.9, 5, false).bg).toBe(lightColors.heatHot);
    expect(getHeatmapColor(0.9, 5, true).bg).toBe(darkColors.heatHot);
    expect(getHeatmapColor(0.1, 5, false).bg).toBe(lightColors.heatCold);
    expect(getHeatmapColor(0.1, 5, true).bg).toBe(darkColors.heatCold);
  });

  it('draws a number that never appeared in the muted text colour', () => {
    expect(getHeatmapColor(0, 0, false)).toEqual({ bg: '#E5E7EB', text: lightColors.textMuted });
    expect(getHeatmapColor(0, 0, true)).toEqual({ bg: '#374151', text: darkColors.textMuted });
  });

  it('keeps the middle buckets distinct from the extremes', () => {
    expect(getHeatmapColor(0.5, 3, false).bg).not.toBe(lightColors.heatHot);
    expect(getHeatmapColor(0.3, 3, false).bg).not.toBe(lightColors.heatCold);
  });
});
