import { render } from '@testing-library/react-native';
import { StyleSheet, View, type TextStyle, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, lightColors } from '../index';
import { SECTION_LABEL_OMITTED_STYLE_KEYS } from './layoutStyle';
import { SectionLabel } from './SectionLabel';

describe('design-system SectionLabel', () => {
  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('caption/600/secondary, no uppercase transform (%s)', async (mode, colors) => {
    const { getByText } = await render(
      <ThemeProvider mode={mode} onModeChange={jest.fn()}>
        <SectionLabel>Recent draws</SectionLabel>
      </ThemeProvider>,
    );
    const s = StyleSheet.flatten(getByText('Recent draws').props.style as TextStyle) as TextStyle;
    expect(s.fontSize).toBe(12);
    expect(s.fontWeight).toBe('600');
    expect(s.color).toBe(colors.textSecondary);
    expect(s.textTransform).toBeUndefined();
  });

  it('renders trailing action slot; row direction follows provider', async () => {
    const { getByTestId } = await render(
      <ThemeProvider mode="light" onModeChange={jest.fn()} direction="rtl">
        <SectionLabel testID="l" action={<View testID="act" />}>תוצאות</SectionLabel>
      </ThemeProvider>,
    );
    expect(getByTestId('act')).toBeTruthy();
    const s = StyleSheet.flatten(getByTestId('l').props.style as ViewStyle) as ViewStyle;
    expect(s.flexDirection).toBe('row');
    expect(s.direction).toBe('rtl');
    expect(s.justifyContent).toBe('space-between');
  });

  it('label is a header and shrinks before the action', async () => {
    const { getByText } = await render(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <SectionLabel action={<View />}>Sets</SectionLabel>
      </ThemeProvider>,
    );
    const node = getByText('Sets');
    expect(node.props.accessibilityRole).toBe('header');
    const s = StyleSheet.flatten(node.props.style as TextStyle) as TextStyle;
    expect(s.flexShrink).toBe(1);
  });

  it('cast style cannot restyle the row (clamp sentinel)', async () => {
    const sentinel = Object.fromEntries(
      SECTION_LABEL_OMITTED_STYLE_KEYS.map((k) => [k, 999]),
    ) as ViewStyle;
    const { getByTestId } = await render(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <SectionLabel testID="l" style={sentinel as never}>Sets</SectionLabel>
      </ThemeProvider>,
    );
    const s = StyleSheet.flatten(getByTestId('l').props.style as ViewStyle) as ViewStyle;
    expect(s.flexDirection).toBe('row');
    expect(s.marginTop).toBeUndefined();
    expect(s.padding).toBeUndefined();
    expect(s.backgroundColor).toBeUndefined();
  });
});
