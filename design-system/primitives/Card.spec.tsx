import { render } from '@testing-library/react-native';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, lightColors, type Direction, type ThemeMode } from '../index';
import { Card } from './Card';
import { CARD_OMITTED_STYLE_KEYS } from './layoutStyle';

async function renderCard(ui: React.ReactElement, mode: ThemeMode = 'light', direction: Direction = 'ltr') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>{ui}</ThemeProvider>,
  );
}
const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;

describe('design-system Card', () => {
  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('outline is flat surface+border in %s (D6 default)', async (mode, colors) => {
    const { getByTestId } = await renderCard(<Card testID="c"><View /></Card>, mode);
    const s = flat(getByTestId('c'));
    expect(s.backgroundColor).toBe(colors.surface);
    expect(s.borderColor).toBe(colors.border);
    expect(s.borderWidth).toBe(1);
    expect(s.borderRadius).toBe(16);
    expect(s.padding).toBe(16);
    expect(s.elevation).toBeUndefined();
    expect(s.shadowOpacity).toBeUndefined();
  });

  it('elevated is shadow opt-in', async () => {
    const { getByTestId } = await renderCard(<Card testID="c" variant="elevated"><View /></Card>);
    const s = flat(getByTestId('c'));
    expect(s.elevation).toBe(2);
    expect(s.shadowOpacity).toBe(0.08);
  });

  it('padding/gap come from spacing tokens, none is 0', async () => {
    const { getByTestId, rerender } = await renderCard(
      <Card testID="c" padding="sm" gap="md"><View /></Card>,
    );
    expect(flat(getByTestId('c')).padding).toBe(8);
    expect(flat(getByTestId('c')).gap).toBe(12);
    await rerender(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <Card testID="c" padding="none"><View /></Card>
      </ThemeProvider>,
    );
    expect(flat(getByTestId('c')).padding).toBe(0);
  });

  it.each(['ltr', 'rtl'] as const)('direction follows provider (%s)', async (direction) => {
    const { getByTestId } = await renderCard(<Card testID="c"><View /></Card>, 'dark', direction);
    expect(flat(getByTestId('c')).direction).toBe(direction);
  });

  it('cast style cannot restyle variant or padding (clamp sentinel)', async () => {
    const sentinel = Object.fromEntries(
      CARD_OMITTED_STYLE_KEYS.map((k) => [k, k === 'opacity' ? 0.1 : 999]),
    ) as ViewStyle;
    const { getByTestId } = await renderCard(
      <Card testID="c" style={sentinel as never}><View /></Card>,
    );
    const s = flat(getByTestId('c'));
    expect(s.backgroundColor).toBe(lightColors.surface);
    expect(s.borderRadius).toBe(16);
    expect(s.padding).toBe(16);
    expect(s.opacity).toBe(1);
    expect(s.elevation).toBeUndefined();
  });

  it('caller layout style still applies (margin/flex)', async () => {
    const { getByTestId } = await renderCard(
      <Card testID="c" style={{ marginTop: 8, flex: 1 }}><View /></Card>,
    );
    const s = flat(getByTestId('c'));
    expect(s.marginTop).toBe(8);
    expect(s.flex).toBe(1);
  });
});

describe('design-system Card borderTone/clip (#235 R1)', () => {
  it('borderTone strong uses borderStrong (pinned/emphasis shells)', async () => {
    const { getByTestId } = await renderCard(
      <Card testID="c" borderTone="strong"><View /></Card>,
    );
    expect(flat(getByTestId('c')).borderColor).toBe(lightColors.borderStrong);
  });
  it('clip hides overflow; default visible', async () => {
    const { getByTestId, rerender } = await renderCard(<Card testID="c" clip><View /></Card>);
    expect(flat(getByTestId('c')).overflow).toBe('hidden');
    await rerender(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <Card testID="c"><View /></Card>
      </ThemeProvider>,
    );
    expect(flat(getByTestId('c')).overflow).toBe('visible');
  });
});
