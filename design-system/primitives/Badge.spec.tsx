import { render } from '@testing-library/react-native';
import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, icons, lightColors, type ThemeMode } from '../index';
import { Badge, type BadgeTone } from './Badge';
import { Icon } from './Icon';
import { Text } from './Text';

const SCHEMES = [
  { mode: 'light', colors: lightColors },
  { mode: 'dark', colors: darkColors },
] as const;
const TONES: BadgeTone[] = ['neutral', 'primary', 'accent', 'success', 'danger', 'strong'];

async function renderBadge(ui: React.ReactElement, mode: ThemeMode = 'light', direction: 'ltr' | 'rtl' = 'ltr') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}
const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;

function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16) / 255);
    const lin = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('design-system Badge', () => {
  it.each(SCHEMES)('every tone fill/border/label + AA label in $mode', async ({ mode, colors }) => {
    const expected: Record<BadgeTone, { bg: string; border: string; label: string }> = {
      neutral: { bg: colors.surfaceSecondary, border: colors.border, label: colors.textSecondary },
      primary: { bg: colors.primary, border: colors.primary, label: colors.primaryText },
      accent: { bg: colors.accentSubtle, border: colors.accent, label: colors.accent },
      success: { bg: colors.successSubtle, border: colors.success, label: colors.text },
      danger: { bg: colors.dangerSubtle, border: colors.danger, label: colors.danger },
      strong: { bg: colors.strongSubtle, border: colors.strong, label: colors.text },
    };
    for (const tone of TONES) {
      const { getByTestId, getByText, unmount } = await renderBadge(
        <Badge testID="b" tone={tone}>{tone}</Badge>,
        mode,
      );
      const s = flat(getByTestId('b'));
      expect(s.backgroundColor).toBe(expected[tone].bg);
      expect(s.borderColor).toBe(expected[tone].border);
      expect(s.borderRadius).toBe(999);
      expect(s.alignSelf).toBe('flex-start');
      expect((flat(getByText(tone)) as TextStyle).color).toBe(expected[tone].label);
      expect(contrast(expected[tone].label, expected[tone].bg)).toBeGreaterThanOrEqual(4.5);
      await unmount();
    }
  });

  it('success/strong tone-on-subtle really would fail AA in light (label choice pinned)', () => {
    expect(contrast(lightColors.success, lightColors.successSubtle)).toBeLessThan(4.5);
    expect(contrast(lightColors.strong, lightColors.strongSubtle)).toBeLessThan(4.5);
  });

  it('non-interactive: no role, no press handler; icon slot + RTL', async () => {
    const { getByTestId, getByText } = await renderBadge(
      <Badge testID="b" tone="primary" icon={<Icon icon={icons.Crown} size="sm" />}>PRO</Badge>,
      'dark',
      'rtl',
    );
    const node = getByTestId('b');
    expect(node.props.accessibilityRole).toBeUndefined();
    expect(node.props.onPress).toBeUndefined();
    expect(getByText('PRO')).toBeTruthy();
    expect(flat(node).direction).toBe('rtl');
  });

  it('success/strong icon slot carries the full-strength tone', async () => {
    const ok = await renderBadge(
      <Badge testID="b" tone="success" icon={<Icon icon={icons.Check} size="sm" />}>Saved</Badge>,
    );
    // Host-level equivalent of the old glyph type query: the tone the Icon
    // paints, pinned to one Svg inside the badge.
    const okGlyphs = ok.getByTestId('b').queryAll((node) => node.type === 'RNSVGSvgView');
    expect(okGlyphs).toHaveLength(1);
    expect(okGlyphs[0].props.stroke).toBe(lightColors.success);
    await ok.unmount();
    const strong = await renderBadge(
      <Badge testID="b" tone="strong" icon={<Icon icon={icons.Star} size="sm" />}>Strong</Badge>,
    );
    const strongGlyphs = strong.getByTestId('b').queryAll((node) => node.type === 'RNSVGSvgView');
    expect(strongGlyphs).toHaveLength(1);
    expect(strongGlyphs[0].props.stroke).toBe(lightColors.strong);
  });

  it('strong icon tone does not leak into slot Text (stays default)', async () => {
    const { getByText } = await renderBadge(
      <Badge tone="strong" icon={<Text>slot</Text>}>Strong</Badge>,
    );
    expect((flat(getByText('slot')) as TextStyle).color).toBe(lightColors.text);
  });

  it('empty label throws in dev', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await renderBadge(<Badge>{''}</Badge>);
    }).rejects.toThrow(/non-empty/);
    spy.mockRestore();
  });

  it('cast style cannot restyle or stretch the pill', async () => {
    const { getByTestId } = await renderBadge(
      <Badge
        testID="b"
        tone="danger"
        style={{ backgroundColor: 'red', width: 300, flexGrow: 1, marginStart: 99 } as never}
      >
        Failed
      </Badge>,
    );
    const s = flat(getByTestId('b'));
    expect(s.backgroundColor).toBe(lightColors.dangerSubtle);
    expect(s.width).toBeUndefined();
    expect(s.flexGrow).toBeUndefined();
    expect(s.marginStart).toBeUndefined();
  });
});
