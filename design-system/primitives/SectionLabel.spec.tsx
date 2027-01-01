import { render } from '@testing-library/react-native';
import { StyleSheet, View, type TextStyle, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, lightColors } from '../index';
import { SectionLabel } from './SectionLabel';

describe('design-system SectionLabel', () => {
  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('caption/600/secondary, no uppercase transform (%s)', (mode, colors) => {
    const { getByText } = render(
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

  it('renders trailing action slot; row direction follows provider', () => {
    const { getByTestId } = render(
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
});
