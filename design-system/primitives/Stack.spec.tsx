import { render } from '@testing-library/react-native';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { ThemeProvider, type Direction } from '../index';
import { STACK_OMITTED_STYLE_KEYS } from './layoutStyle';
import { Row, Stack } from './Stack';

async function renderUi(ui: React.ReactElement, direction: Direction = 'ltr') {
  return await render(
    <ThemeProvider mode="light" onModeChange={jest.fn()} direction={direction}>{ui}</ThemeProvider>,
  );
}
const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;

describe('design-system Stack/Row', () => {
  it('Stack is column, Row is row, gap is a spacing token', async () => {
    const { getByTestId } = await renderUi(
      <>
        <Stack testID="s" gap="md"><View /></Stack>
        <Row testID="r" gap="sm"><View /></Row>
      </>,
    );
    expect(flat(getByTestId('s')).flexDirection).toBe('column');
    expect(flat(getByTestId('s')).gap).toBe(12);
    expect(flat(getByTestId('r')).flexDirection).toBe('row');
    expect(flat(getByTestId('r')).gap).toBe(8);
  });

  it.each(['ltr', 'rtl'] as const)('direction injected (%s) so rows mirror', async (direction) => {
    const { getByTestId } = await renderUi(<Row testID="r"><View /></Row>, direction);
    expect(flat(getByTestId('r')).direction).toBe(direction);
  });

  it('align/justify are closed enums mapped to flex values', async () => {
    const { getByTestId } = await renderUi(
      <Row testID="r" align="center" justify="space-between" wrap><View /></Row>,
    );
    const s = flat(getByTestId('r'));
    expect(s.alignItems).toBe('center');
    expect(s.justifyContent).toBe('space-between');
    expect(s.flexWrap).toBe('wrap');
  });

  it('cast style cannot add margins/padding or flip the axis', async () => {
    const sentinel = Object.fromEntries(
      STACK_OMITTED_STYLE_KEYS.map((k) => [k, 999]),
    ) as ViewStyle;
    const { getByTestId } = await renderUi(
      <Stack testID="s" style={sentinel as never}><View /></Stack>,
    );
    const s = flat(getByTestId('s'));
    expect(s.flexDirection).toBe('column');
    expect(s.marginTop).toBeUndefined();
    expect(s.padding).toBeUndefined();
    expect(s.backgroundColor).toBeUndefined();
  });
});
