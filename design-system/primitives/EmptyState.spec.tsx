import { render } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, icons, lightColors, type ThemeMode } from '../index';
import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { Icon } from './Icon';

function renderEmpty(ui: React.ReactElement, mode: ThemeMode = 'light', direction: 'ltr' | 'rtl' = 'ltr') {
  return render(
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
  ] as const)('icon/title/body/action composition in %s', (mode, colors) => {
    const { getByTestId, getByText, getByRole, UNSAFE_getAllByProps } = renderEmpty(
      <EmptyState
        testID="e"
        icon={<Icon icon={icons.Bookmark} size="lg" />}
        title="No saved sets"
        body="Build a set and it will show up here."
        action={<Button onPress={jest.fn()}>Build a set</Button>}
      />,
      mode,
    );
    const iconHost = UNSAFE_getAllByProps({ testID: 'e-icon' }).find((n) => typeof n.type === 'string')!;
    expect(flat(iconHost).backgroundColor).toBe(colors.surfaceSecondary);
    expect(getByRole('header')).toBeTruthy();
    expect(getByText('No saved sets')).toBeTruthy();
    expect(getByText('Build a set and it will show up here.')).toBeTruthy();
    expect(getByText('Build a set')).toBeTruthy();
    const root = flat(getByTestId('e'));
    expect(root.alignItems).toBe('center');
    expect(root.padding).toBe(24);
  });

  it('title-only renders without icon/body/action; RTL direction injected', () => {
    const { getByTestId, queryByTestId, getByText } = renderEmpty(
      <EmptyState testID="e" title="Nothing here" />,
      'dark',
      'rtl',
    );
    expect(queryByTestId('e-icon')).toBeNull();
    expect(getByText('Nothing here')).toBeTruthy();
    expect(flat(getByTestId('e')).direction).toBe('rtl');
  });

  it('icon circle is decorative for assistive tech', () => {
    const { UNSAFE_getAllByProps } = renderEmpty(
      <EmptyState testID="e" icon={<Icon icon={icons.Info} />} title="T" />,
    );
    const host = UNSAFE_getAllByProps({ testID: 'e-icon' }).find((n) => typeof n.type === 'string')!;
    expect(host.props.accessible).toBe(false);
    expect(host.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('icon defaults to secondary tone; empty title throws in dev', () => {
    const { UNSAFE_getByType } = renderEmpty(
      <EmptyState icon={<Icon icon={icons.Info} />} title="T" />,
    );
    expect(UNSAFE_getByType(icons.Info).props.color).toBe(lightColors.textSecondary);
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderEmpty(<EmptyState title="" />)).toThrow(/non-empty/);
    spy.mockRestore();
  });

  it('cast style cannot restyle arrangement or padding', () => {
    const { getByTestId } = renderEmpty(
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
