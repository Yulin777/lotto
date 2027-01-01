import { render } from '@testing-library/react-native';
import { StyleSheet, type TextStyle } from 'react-native';
import {
  ThemeProvider,
  darkColors,
  lightColors,
  typography,
  type Direction,
  type ThemeMode,
} from '../index';
import { TEXT_OMITTED_STYLE_KEYS } from './layoutStyle';
import { Text, type TextTone, type TextVariant } from './Text';

const VARIANTS = Object.keys(typography) as TextVariant[];
const SCHEMES: { mode: ThemeMode; colors: typeof lightColors }[] = [
  { mode: 'light', colors: lightColors },
  { mode: 'dark', colors: darkColors },
];
const DIRECTIONS: Direction[] = ['ltr', 'rtl'];

async function renderText(ui: React.ReactElement, mode: ThemeMode = 'light', direction: Direction = 'ltr') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}

function flatStyle(node: { props: { style?: unknown } }): TextStyle {
  return StyleSheet.flatten(node.props.style as TextStyle) as TextStyle;
}

describe('design-system Text', () => {
  it.each(SCHEMES)('renders every variant with scale values in $mode', async ({ mode, colors }) => {
    for (const variant of VARIANTS) {
      const { getByTestId, unmount } = await renderText(
        <Text testID="t" variant={variant}>
          Sample
        </Text>,
        mode,
      );
      const style = flatStyle(getByTestId('t'));
      expect(style.fontSize).toBe(typography[variant].fontSize);
      expect(style.lineHeight).toBe(typography[variant].lineHeight);
      expect(style.fontWeight).toBe(typography[variant].fontWeight);
      expect(style.color).toBe(colors.text);
      await unmount();
    }
  });

  it('keeps D4 half-steps as named variants', async () => {
    const { getByTestId } = await renderText(
      <>
        <Text testID="bodySm" variant="bodySm">
          a
        </Text>
        <Text testID="captionSm" variant="captionSm">
          b
        </Text>
      </>,
    );
    expect(flatStyle(getByTestId('bodySm')).fontSize).toBe(13.5);
    expect(flatStyle(getByTestId('captionSm')).fontSize).toBe(12.5);
  });

  it.each(SCHEMES)('maps tones to semantic tokens in $mode', async ({ mode, colors }) => {
    const tones: Record<TextTone, string> = {
      default: colors.text,
      secondary: colors.textSecondary,
      danger: colors.danger,
      success: colors.success,
      accent: colors.accent,
      onPrimary: colors.primaryText,
    };
    for (const [tone, expected] of Object.entries(tones)) {
      const { getByTestId, unmount } = await renderText(
        <Text testID="t" tone={tone as TextTone}>
          Sample
        </Text>,
        mode,
      );
      expect(flatStyle(getByTestId('t')).color).toBe(expected);
      await unmount();
    }
    // Positive control: the schemes really do differ, so the loop above
    // cannot pass against a hard-coded palette.
    expect(lightColors.text).not.toBe(darkColors.text);
  });

  it.each(DIRECTIONS)('align start/end follow direction=%s', async (direction) => {
    const { getByTestId } = await renderText(
      <>
        <Text testID="start" align="start">
          a
        </Text>
        <Text testID="end" align="end">
          b
        </Text>
        <Text testID="center" align="center">
          c
        </Text>
      </>,
      'light',
      direction,
    );
    expect(flatStyle(getByTestId('start')).textAlign).toBe(direction === 'rtl' ? 'right' : 'left');
    expect(flatStyle(getByTestId('end')).textAlign).toBe(direction === 'rtl' ? 'left' : 'right');
    expect(flatStyle(getByTestId('center')).textAlign).toBe('center');
  });

  it('always respects font scaling and composes children', async () => {
    const { getByTestId, getByText } = await renderText(
      <Text testID="t" variant="body">
        Outer <Text variant="bodySm" tone="secondary">inner</Text>
      </Text>,
    );
    expect(getByTestId('t').props.allowFontScaling).toBe(true);
    expect(getByText(/inner/)).toBeTruthy();
  });

  it('nested Text inherits variant/tone unless restated', async () => {
    const { getByText } = await renderText(
      <Text variant="heading" tone="danger">
        outer <Text>inner</Text>
      </Text>,
    );
    const inner = flatStyle(getByText('inner'));
    expect(inner.fontSize).toBe(typography.heading.fontSize);
    expect(inner.color).toBe(lightColors.danger);
  });

  it('nested Text inherits align and weight unless restated', async () => {
    // RTL: inherited center must stay center, not fall back to start
    // (= right in RTL) — the #229 round-2 probe shape.
    const { getByText } = await renderText(
      <Text align="center" weight="600">
        outer <Text>inner</Text>
      </Text>,
      'light',
      'rtl',
    );
    const inner = flatStyle(getByText('inner'));
    expect(inner.textAlign).toBe('center');
    expect(inner.fontWeight).toBe('600');
    const restated = await renderText(
      <Text align="center">
        outer <Text align="end">inner2</Text>
      </Text>,
      'light',
      'rtl',
    );
    expect(flatStyle(restated.getByText('inner2')).textAlign).toBe('left');
  });

  it('align defaults to logical start', async () => {
    const ltr = await renderText(<Text testID="t">a</Text>, 'light', 'ltr');
    expect(flatStyle(ltr.getByTestId('t')).textAlign).toBe('left');
    const rtl = await renderText(<Text testID="t">a</Text>, 'light', 'rtl');
    expect(flatStyle(rtl.getByTestId('t')).textAlign).toBe('right');
  });

  it('press/font-shrink passthroughs and visual style overrides do not typecheck', () => {
    const bad = (
      // @ts-expect-error onPress is not part of the Text API
      <Text onPress={jest.fn()}>x</Text>
    );
    const bad2 = (
      // @ts-expect-error adjustsFontSizeToFit shrinks against user font scale
      <Text adjustsFontSizeToFit>x</Text>
    );
    const bad3 = (
      // @ts-expect-error style cannot override variant fontSize
      <Text style={{ fontSize: 8 }}>x</Text>
    );
    const bad4 = (
      // @ts-expect-error style cannot hide text via opacity; tone owns visuals
      <Text style={{ opacity: 0 }}>x</Text>
    );
    const bad5 = (
      // @ts-expect-error style cannot set a foreign fontFamily
      <Text style={{ fontFamily: 'Comic Sans MS' }}>x</Text>
    );
    // #229 round 3 probe: these compiled with no cast and survived.
    const bad6 = (
      // @ts-expect-error style cannot hide text via transform scale
      <Text style={{ transform: [{ scale: 0 }] }}>x</Text>
    );
    const bad7 = (
      // @ts-expect-error fontStyle is type-owned, not a layout hatch
      <Text style={{ fontStyle: 'italic' }}>x</Text>
    );
    const bad8 = (
      // @ts-expect-error background highlight is type-owned
      <Text style={{ backgroundColor: 'red' }}>x</Text>
    );
    const bad9 = (
      // @ts-expect-error textDecoration is type-owned
      <Text style={{ textDecorationLine: 'underline' }}>x</Text>
    );
    const ok = <Text style={{ display: 'none', marginTop: 4 }}>x</Text>;
    expect(bad && bad2 && bad3 && bad4 && bad5 && bad6 && bad7 && bad8 && bad9 && ok).toBeTruthy();
  });

  it('caller style cannot override variant size or tone color at runtime', async () => {
    const { getByTestId } = await renderText(
      <Text
        testID="t"
        variant="body"
        style={
          { fontSize: 8, color: 'red', opacity: 0, fontFamily: 'Comic Sans MS' } as never
        }
      >
        x
      </Text>,
    );
    const style = flatStyle(getByTestId('t'));
    expect(style.fontSize).toBe(typography.body.fontSize);
    expect(style.color).toBe(lightColors.text);
    expect(style.opacity).toBe(1);
    expect(style.fontFamily).toBeUndefined();
  });

  it('every omitted key is cast-clamped, layout keys still apply', async () => {
    const sentinel = Object.fromEntries(
      TEXT_OMITTED_STYLE_KEYS.map((key) => [key, 999]),
    );
    const { getByTestId } = await renderText(
      <Text testID="t" style={{ ...sentinel, marginTop: 7 } as never}>
        x
      </Text>,
    );
    const style = flatStyle(getByTestId('t')) as Record<string, unknown>;
    for (const key of TEXT_OMITTED_STYLE_KEYS) {
      expect(style[key]).not.toBe(999);
    }
    expect(style.transform).toBeUndefined();
    expect(style.fontStyle).toBeUndefined();
    expect(style.backgroundColor).toBeUndefined();
    expect(style.textDecorationLine).toBeUndefined();
    expect(style.marginTop).toBe(7);
  });

  it('tone contrast guard: AA tones pass, success pinned, muted excluded', () => {
    const contrast = (a: string, b: string) => {
      const lum = (hex: string) => {
        const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16) / 255);
        const lin = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
        return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
      };
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    for (const colors of [lightColors, darkColors]) {
      for (const backdrop of [colors.bg, colors.surface]) {
        expect(contrast(colors.text, backdrop)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(colors.textSecondary, backdrop)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(colors.danger, backdrop)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(colors.accent, backdrop)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(colors.primaryText, colors.primary)).toBeGreaterThanOrEqual(4.5);
      // Positive control: the excluded muted token really does fail,
      // even large-text 3:1 in light — this guard can fail.
      expect(contrast(colors.textMuted, colors.bg)).toBeLessThan(4.5);
    }
    expect(contrast(lightColors.textMuted, lightColors.bg)).toBeLessThan(3);
    // success: pinned known limit in light (large/status/icons only),
    // AA in dark. A token change worsening either fails here.
    expect(contrast(lightColors.success, lightColors.bg)).toBeGreaterThanOrEqual(4.0);
    expect(contrast(lightColors.success, lightColors.bg)).toBeLessThan(4.5);
    expect(contrast(darkColors.success, darkColors.bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('light/dark x LTR/RTL smoke: scheme color and alignment both apply', async () => {
    for (const { mode, colors } of SCHEMES) {
      for (const direction of DIRECTIONS) {
        const { getByTestId, unmount } = await renderText(
          <Text testID="t" variant="heading" align="start">
            שלום
          </Text>,
          mode,
          direction,
        );
        const style = flatStyle(getByTestId('t'));
        expect(style.color).toBe(colors.text);
        expect(style.textAlign).toBe(direction === 'rtl' ? 'right' : 'left');
        await unmount();
      }
    }
  });
});
