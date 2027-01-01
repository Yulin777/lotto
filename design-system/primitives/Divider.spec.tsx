import { render } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, lightColors } from '../index';
import { Divider } from './Divider';

const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;
// accessible={false} hides Divider from the default getByTestId, so the
// query opts into hidden elements to reach the host node carrying style.
type Rendered = Awaited<ReturnType<typeof render>>;
const host = (r: Rendered, testID: string) =>
  r.getByTestId(testID, { includeHiddenElements: true });

describe('design-system Divider', () => {
  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('horizontal hairline in border token (%s), decorative', async (mode, colors) => {
    const rendered = await render(
      <ThemeProvider mode={mode} onModeChange={jest.fn()}>
        <Divider testID="d" />
      </ThemeProvider>,
    );
    const node = host(rendered, 'd');
    const s = flat(node);
    expect(s.height).toBe(StyleSheet.hairlineWidth);
    expect(s.backgroundColor).toBe(colors.border);
    expect(node.props.accessible).toBe(false);
    expect(node.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('vertical swaps the hairline axis; inset is logical margin', async () => {
    const rendered = await render(
      <ThemeProvider mode="light" onModeChange={jest.fn()} direction="rtl">
        <>
          <Divider testID="h" inset="lg" />
          <Divider testID="v" orientation="vertical" inset="sm" />
        </>
      </ThemeProvider>,
    );
    expect(flat(host(rendered, 'h')).marginStart).toBe(16);
    expect(flat(host(rendered, 'h')).marginEnd).toBe(16);
    expect(flat(host(rendered, 'v')).width).toBe(StyleSheet.hairlineWidth);
    expect(flat(host(rendered, 'v')).marginTop).toBe(8);
  });

  it('cast style cannot thicken or recolor it', async () => {
    const rendered = await render(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <Divider testID="d" style={{ height: 99, backgroundColor: 'red', marginStart: 99, flex: 1, flexGrow: 1 } as never} />
      </ThemeProvider>,
    );
    const s = flat(host(rendered, 'd'));
    expect(s.height).toBe(StyleSheet.hairlineWidth);
    expect(s.backgroundColor).toBe(lightColors.border);
    expect(s.marginStart).toBe(0);
    expect(s.flex).toBeUndefined();
    expect(s.flexGrow).toBeUndefined();
  });
});
