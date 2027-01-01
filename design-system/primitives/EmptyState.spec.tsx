import { render } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, icons, lightColors, type ThemeMode } from '../index';
import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { Icon } from './Icon';

async function renderEmpty(ui: React.ReactElement, mode: ThemeMode = 'light', direction: 'ltr' | 'rtl' = 'ltr') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}
const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;

describe('design-system EmptyState', () => {
  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('icon/title/body/action composition in %s', async (mode, colors) => {
    const { getByTestId, getByText, getByRole } = await renderEmpty(
      <EmptyState
        testID="e"
        icon={<Icon icon={icons.Bookmark} size="lg" />}
        title="No saved sets"
        body="Build a set and it will show up here."
        action={<Button onPress={jest.fn()}>Build a set</Button>}
      />,
      mode,
    );
    const iconHost = getByTestId('e-icon', { includeHiddenElements: true });
    expect(flat(iconHost).backgroundColor).toBe(colors.surfaceSecondary);
    expect(getByRole('header')).toBeTruthy();
    expect(getByText('No saved sets')).toBeTruthy();
    expect(getByText('Build a set and it will show up here.')).toBeTruthy();
    expect(getByText('Build a set')).toBeTruthy();
    const root = flat(getByTestId('e'));
    expect(root.alignItems).toBe('center');
    expect(root.padding).toBe(24);
  });

  it('title-only renders without icon/body/action; RTL direction injected', async () => {
    const { getByTestId, queryByTestId, getByText } = await renderEmpty(
      <EmptyState testID="e" title="Nothing here" />,
      'dark',
      'rtl',
    );
    expect(queryByTestId('e-icon')).toBeNull();
    expect(getByText('Nothing here')).toBeTruthy();
    expect(flat(getByTestId('e')).direction).toBe('rtl');
  });

  it('icon circle is decorative for assistive tech', async () => {
    const { getByTestId } = await renderEmpty(
      <EmptyState testID="e" icon={<Icon icon={icons.Info} />} title="T" />,
    );
    const host = getByTestId('e-icon', { includeHiddenElements: true });
    expect(host.props.accessible).toBe(false);
    expect(host.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('icon defaults to secondary tone; empty title throws in dev', async () => {
    const { getByTestId } = await renderEmpty(
      <EmptyState testID="e" icon={<Icon icon={icons.Info} />} title="T" />,
    );
    // Host-level equivalent of the old glyph type query: the icon's default
    // secondary tone, read off the Svg the Icon paints, pinned to one node.
    const glyphs = getByTestId('e').queryAll((node) => node.type === 'RNSVGSvgView');
    expect(glyphs).toHaveLength(1);
    expect(glyphs[0].props.stroke).toBe(lightColors.textSecondary);
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await renderEmpty(<EmptyState title="" />);
    }).rejects.toThrow(/non-empty/);
    spy.mockRestore();
  });

  it('cast style cannot restyle arrangement or padding', async () => {
    const { getByTestId } = await renderEmpty(
      <EmptyState
        testID="e"
        title="T"
        style={{ alignItems: 'flex-start', padding: 0, backgroundColor: 'red', marginTop: 99 } as never}
      />,
    );
    const s = flat(getByTestId('e'));
    expect(s.alignItems).toBe('center');
    expect(s.padding).toBe(24);
    expect(s.backgroundColor).toBeUndefined();
    expect(s.marginTop).toBeUndefined();
  });
});
