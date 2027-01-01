import { render } from '@testing-library/react-native';
import {
  ThemeProvider,
  darkColors,
  icons,
  lightColors,
  type Direction,
  type ThemeMode,
} from '../index';
import { Icon } from './Icon';

async function renderIcon(ui: React.ReactElement, mode: ThemeMode = 'light', direction: Direction = 'ltr') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}

describe('design-system Icon', () => {
  it('applies size tokens 16/20/24 and defaults to md + primary tone', async () => {
    const { UNSAFE_getByType, rerender } = await renderIcon(<Icon icon={icons.Star} />);
    expect(UNSAFE_getByType(icons.Star).props.size).toBe(20);
    expect(UNSAFE_getByType(icons.Star).props.color).toBe(lightColors.text);
    for (const [size, dp] of [['sm', 16], ['md', 20], ['lg', 24]] as const) {
      rerender(
        <ThemeProvider mode="light" onModeChange={jest.fn()}>
          <Icon icon={icons.Star} size={size} />
        </ThemeProvider>,
      );
      expect(UNSAFE_getByType(icons.Star).props.size).toBe(dp);
    }
  });

  it('tone color follows the scheme (light vs dark differ)', async () => {
    const light = await renderIcon(<Icon icon={icons.Bell} tone="accent" />, 'light');
    expect(light.UNSAFE_getByType(icons.Bell).props.color).toBe(lightColors.accent);
    const dark = await renderIcon(<Icon icon={icons.Bell} tone="accent" />, 'dark');
    expect(dark.UNSAFE_getByType(icons.Bell).props.color).toBe(darkColors.accent);
    expect(lightColors.accent).not.toBe(darkColors.accent);
  });

  it('directional icons mirror only in RTL; non-directional never flip', async () => {
    const rtl = await renderIcon(
      <Icon icon={icons.ChevronRight} directional testID="chev" />,
      'light',
      'rtl',
    );
    // Wrapper View owns the flip + testID.
    expect(rtl.getByTestId('chev', { includeHiddenElements: true }).props.style).toEqual({ transform: [{ scaleX: -1 }] });
    // Rendered Svg tree carries no transform/matrix/testID leak: lucide
    // spreads extra props onto every path, which double-applied the
    // flip before the wrapper existed. This assertion can fail.
    const svgNodes = rtl.UNSAFE_root.findAll(
      (node) => typeof node.type === 'string' && node.type.startsWith('RNSVG'),
    );
    expect(svgNodes.length).toBeGreaterThan(0);
    for (const node of svgNodes) {
      expect(node.props.testID).toBeUndefined();
      expect(node.props.transform).toBeUndefined();
      expect(node.props.matrix).toBeUndefined();
      expect(JSON.stringify(node.props.style ?? {})).not.toContain('scaleX');
    }
    const ltr = await renderIcon(
      <Icon icon={icons.ChevronRight} directional testID="chev" />,
      'light',
      'ltr',
    );
    expect(ltr.getByTestId('chev', { includeHiddenElements: true }).props.style).toBeUndefined();
    const plain = await renderIcon(<Icon icon={icons.Check} testID="check" />, 'dark', 'rtl');
    expect(plain.getByTestId('check', { includeHiddenElements: true }).props.style).toBeUndefined();
  });

  it('is decorative: hidden from assistive tech, name lives on the control', async () => {
    const { getByTestId } = await renderIcon(<Icon icon={icons.X} testID="x" />);
    const wrapper = getByTestId('x', { includeHiddenElements: true });
    expect(wrapper.props.accessible).toBe(false);
    expect(wrapper.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('light/dark x LTR/RTL smoke', async () => {
    for (const [mode, colors] of [['light', lightColors], ['dark', darkColors]] as const) {
      for (const direction of ['ltr', 'rtl'] as const) {
        const { UNSAFE_getByType, getByTestId, unmount } = await renderIcon(
          <Icon icon={icons.ChevronRight} directional tone="secondary" testID="chev" />,
          mode,
          direction,
        );
        const glyph = UNSAFE_getByType(icons.ChevronRight);
        expect(glyph.props.color).toBe(colors.textSecondary);
        expect(glyph.props.style).toBeUndefined();
        expect(getByTestId('chev', { includeHiddenElements: true }).props.style).toEqual(
          direction === 'rtl' ? { transform: [{ scaleX: -1 }] } : undefined,
        );
        unmount();
      }
    }
  });
});
