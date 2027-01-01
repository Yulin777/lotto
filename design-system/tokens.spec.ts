import {
  darkColors,
  iconSizes,
  layers,
  lightColors,
  motion,
  radius,
  shadow,
  spacing,
  typography,
} from './index';

describe('design-system tokens', () => {
  it('color palettes carry identical semantic keys incl. heat tokens', () => {
    expect(Object.keys(lightColors).sort()).toEqual(Object.keys(darkColors).sort());
    expect(Object.keys(lightColors)).toHaveLength(31); // 29 semantic + heatHot/heatCold
    expect(lightColors.heatHot).toBe('#C83232');
    expect(darkColors.heatCold).toBe('#93C5FD');
  });

  it('scales match the DS plan values', () => {
    expect(spacing).toEqual({ xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 });
    expect(radius).toEqual({ sm: 8, md: 12, lg: 16, xl: 20, pill: 999 });
    expect(iconSizes).toEqual({ sm: 16, md: 20, lg: 24 });
    expect(motion).toEqual({ fast: 120, base: 200, slow: 320 });
    expect(layers.sheet).toBeGreaterThan(layers.raised);
    expect(shadow.sheet.elevation).toBeGreaterThan(shadow.card.elevation);
  });

  it('type scale keeps D4 half-steps and derives lineHeight from ratio', () => {
    expect(typography.bodySm.fontSize).toBe(13.5);
    expect(typography.captionSm.fontSize).toBe(12.5);
    for (const step of Object.values(typography)) {
      expect(step.lineHeight).toBe(Math.round(step.fontSize * step.lineHeightRatio));
      expect(['500', '600']).toContain(step.fontWeight);
    }
  });
});
