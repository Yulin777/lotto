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

type Rendered = Awaited<ReturnType<typeof render>>;
/**
 * v14 renders host elements only, so the lucide component the old
 * UNSAFE_getByType found is not in the tree. These assertions were about the
 * size and tone the Icon hands the glyph; on the host they are the Svg's width
 * and stroke. Pinned to a single node so a second glyph cannot make an
 * assertion pass by accident.
 */
const glyphIn = (root: Rendered['container']) => {
  const nodes = root.queryAll((node) => node.type === 'RNSVGSvgView');
  expect(nodes).toHaveLength(1);
  return nodes[0];
};

describe('design-system Icon', () => {
  it('applies size tokens 16/20/24 and defaults to md + primary tone', async () => {
    const { container, rerender } = await renderIcon(<Icon icon={icons.Star} />);
    expect(glyphIn(container).props.width).toBe(20);
    expect(glyphIn(container).props.stroke).toBe(lightColors.text);
    for (const [size, dp] of [['sm', 16], ['md', 20], ['lg', 24]] as const) {
      await rerender(
        <ThemeProvider mode="light" onModeChange={jest.fn()}>
          <Icon icon={icons.Star} size={size} />
        </ThemeProvider>,
      );
      expect(glyphIn(container).props.width).toBe(dp);
    }
  });

  it('tone color follows the scheme (light vs dark differ)', async () => {
    const light = await renderIcon(<Icon icon={icons.Bell} tone="accent" />, 'light');
    expect(glyphIn(light.container).props.stroke).toBe(lightColors.accent);
    const dark = await renderIcon(<Icon icon={icons.Bell} tone="accent" />, 'dark');
    expect(glyphIn(dark.container).props.stroke).toBe(darkColors.accent);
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
    const svgNodes = rtl.container.queryAll(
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
        const { container, getByTestId, unmount } = await renderIcon(
          <Icon icon={icons.ChevronRight} directional tone="secondary" testID="chev" />,
          mode,
          direction,
        );
        const glyph = glyphIn(container);
        expect(glyph.props.stroke).toBe(colors.textSecondary);
        // The Icon hands the glyph size and tone only, never a style, so the
        // RTL flip must not appear in the glyph's own style (lucide sets one).
        expect(JSON.stringify(glyph.props.style ?? {})).not.toContain('scaleX');
        expect(getByTestId('chev', { includeHiddenElements: true }).props.style).toEqual(
          direction === 'rtl' ? { transform: [{ scaleX: -1 }] } : undefined,
        );
        await unmount();
      }
    }
  });
});
