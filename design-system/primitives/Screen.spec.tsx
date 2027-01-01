import { render } from '@testing-library/react-native';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, lightColors, type Direction, type ThemeMode } from '../index';
import { Screen } from './Screen';

jest.mock('react-native-safe-area-context', () => {
  const { View: RNView } = jest.requireActual('react-native');
  return {
    SafeAreaView: ({ children, ...props }: Record<string, unknown>) => (
      <RNView {...props}>{children as React.ReactNode}</RNView>
    ),
  };
});

async function renderScreen(ui: React.ReactElement, mode: ThemeMode = 'light', direction: Direction = 'ltr') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>{ui}</ThemeProvider>,
  );
}
const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;

describe('design-system Screen', () => {
  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('owns bg token + flex, default edges top/bottom (%s)', async (mode, colors) => {
    const { getByTestId } = await renderScreen(<Screen testID="s"><View /></Screen>, mode);
    const node = getByTestId('s');
    expect(flat(node).backgroundColor).toBe(colors.bg);
    expect(flat(node).flex).toBe(1);
    expect(node.props.edges).toEqual(['top', 'bottom']);
    expect(flat(getByTestId('s-content')).padding).toBe(16);
  });

  it('header slot renders above content; scroll opt-in swaps container', async () => {
    const { getByTestId, queryByTestId } = await renderScreen(
      <Screen testID="s" header={<View testID="hdr" />} scroll padding="sm" gap="md">
        <View />
      </Screen>,
    );
    expect(getByTestId('hdr')).toBeTruthy();
    expect(queryByTestId('s-content')).toBeNull();
    const scroll = getByTestId('s-scroll');
    const cc = StyleSheet.flatten(scroll.props.contentContainerStyle as ViewStyle) as ViewStyle;
    expect(cc.padding).toBe(8);
    expect(cc.gap).toBe(12);
    expect(cc.flexGrow).toBe(1);
  });

  it('header slot gets content horizontal padding', async () => {
    const { getByTestId } = await renderScreen(
      <Screen testID="s" header={<View testID="hdr" />} padding="md"><View /></Screen>,
    );
    const wrapper = getByTestId('s-header');
    const s = StyleSheet.flatten(wrapper.props.style as ViewStyle) as ViewStyle;
    expect(s.paddingHorizontal).toBe(12);
  });

  it('keyboardAvoiding opt-in wraps content', async () => {
    const { getByTestId, queryByTestId } = await renderScreen(
      <Screen testID="s" keyboardAvoiding><View /></Screen>,
    );
    expect(getByTestId('s-keyboard')).toBeTruthy();
    expect(queryByTestId('s-scroll')).toBeNull();
    // v14 renders host elements only, so KeyboardAvoidingView's own `behavior`
    // prop is not visible any more. What the behavior produces is: with
    // 'padding' the KAV host carries a paddingBottom in its style, with no
    // behavior it does not. That keeps the platform discrimination the old
    // prop assertion had: iOS padding, Android a no-op wrapper.
    const kavStyle = StyleSheet.flatten(getByTestId('s-keyboard').props.style as ViewStyle);
    expect('paddingBottom' in (kavStyle ?? {})).toBe(Platform.OS === 'ios');
  });

  it.each([
    ['ltr', ['left', 'right']],
    ['rtl', ['right', 'left']],
  ] as const)('logical start/end edges map through direction (%s)', async (direction, expected) => {
    const { getByTestId } = await renderScreen(
      <Screen testID="s" edges={['start', 'end']}><View /></Screen>,
      'light',
      direction,
    );
    expect(getByTestId('s').props.edges).toEqual(expected);
    expect(flat(getByTestId('s')).direction).toBe(direction);
  });

  it('cast style cannot recolor bg, shrink flex, or add padding', async () => {
    const { getByTestId } = await renderScreen(
      <Screen
        testID="s"
        style={{ backgroundColor: 'red', flex: 0, padding: 99, marginTop: 99, alignSelf: 'flex-start' } as never}
      >
        <View />
      </Screen>,
    );
    const s = flat(getByTestId('s'));
    expect(s.backgroundColor).toBe(lightColors.bg);
    expect(s.flex).toBe(1);
    expect(s.padding).toBeUndefined();
    expect(s.marginTop).toBeUndefined();
    expect(s.alignSelf).toBeUndefined();
  });
});
