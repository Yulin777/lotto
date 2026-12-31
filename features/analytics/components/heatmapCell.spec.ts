import { getHeatmapColor } from './heatmapCell';
import { darkColors, lightColors } from '@/lib/theme';

describe('getHeatmapColor (#104)', () => {
  it('keeps the hexes the deleted constants carried', () => {
    // The regression this PR has to guard is "same colour as the deleted
    // C.hot / C.cold", which comparing tokens to tokens cannot catch (#104).
    expect(lightColors.heatHot).toBe('#C83232');
    expect(lightColors.heatCold).toBe('#93C5FD');
    expect(darkColors.heatHot).toBe('#C83232');
    expect(darkColors.heatCold).toBe('#93C5FD');
  });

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
