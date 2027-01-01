import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';
import {
  ThemeProvider,
  darkColors,
  icons,
  lightColors,
  type Direction,
  type ThemeMode,
} from '../index';
import { IconButton, type IconButtonSize, type IconButtonVariant } from './IconButton';
import { ICON_BUTTON_OMITTED_STYLE_KEYS } from './layoutStyle';

const VARIANTS: IconButtonVariant[] = ['primary', 'secondary', 'ghost', 'destructive'];
const SIZES: IconButtonSize[] = ['sm', 'md', 'lg'];
const SCHEMES = [
  { mode: 'light', colors: lightColors },
  { mode: 'dark', colors: darkColors },
] as const;

async function renderIconButton(
  ui: React.ReactElement,
  mode: ThemeMode = 'light',
  direction: Direction = 'ltr',
) {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}

// v14 renders host elements only. The glyph the old type query found is the Svg
// host now (tone -> stroke, size -> width), and the Pressable's style function
// is not in the tree at all: pressing the host in flips the state that function
// receives, so the resolved style is asserted while the press is happening.
const touchEvent = { persist: () => {}, nativeEvent: {}, currentTarget: null, target: null } as never;
const pressIn = async (node: Parameters<typeof fireEvent>[0]) =>
  fireEvent(node, 'responderGrant', touchEvent);
const glyphIn = (root: { queryAll: (p: (node: { type: string }) => boolean) => { props: Record<string, unknown> }[] }) => {
  const nodes = root.queryAll((node) => node.type === 'RNSVGSvgView');
  expect(nodes).toHaveLength(1);
  return nodes[0];
};

function flat(node: { props: { style?: unknown } }): ViewStyle {
  return StyleSheet.flatten(node.props.style as ViewStyle) as ViewStyle;
}

describe('design-system IconButton', () => {
  it('a11y: role button with the required label, press fires', async () => {
    const onPress = jest.fn();
    const { getByRole } = await renderIconButton(
      <IconButton icon={icons.X} accessibilityLabel="Close" onPress={onPress} />,
    );
    const button = getByRole('button', { name: 'Close' });
    expect(button.props.accessibilityState).toEqual({ disabled: false, busy: false });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('missing accessibilityLabel does not typecheck', () => {
    // @ts-expect-error accessibilityLabel is a required prop
    const bad = <IconButton icon={icons.X} onPress={jest.fn()} />;
    expect(bad).toBeTruthy();
  });

  it('guarantees a >=44pt square target at every size', async () => {
    for (const size of SIZES) {
      const { getByTestId, unmount } = await renderIconButton(
        <IconButton testID="ib" icon={icons.X} accessibilityLabel="Close" size={size} onPress={jest.fn()} />,
      );
      const style = flat(getByTestId('ib'));
      expect(style.width).toBeGreaterThanOrEqual(44);
      expect(style.height).toBeGreaterThanOrEqual(44);
      expect(style.width).toBe(style.height);
      expect(style.minWidth).toBeGreaterThanOrEqual(44);
      expect(style.minHeight).toBeGreaterThanOrEqual(44);
      await unmount();
    }
  });

  it.each(SCHEMES)('variant fill and glyph tone match in $mode', async ({ mode, colors }) => {
    const expected: Record<IconButtonVariant, { bg: string; glyph: string }> = {
      primary: { bg: colors.primary, glyph: colors.primaryText },
      secondary: { bg: colors.surface, glyph: colors.text },
      ghost: { bg: 'transparent', glyph: colors.accent },
      destructive: { bg: colors.dangerSubtle, glyph: colors.danger },
    };
    for (const variant of VARIANTS) {
      const { getByTestId, unmount } = await renderIconButton(
        <IconButton
          testID="ib"
          icon={icons.Trash2}
          accessibilityLabel="Delete"
          variant={variant}
          onPress={jest.fn()}
        />,
        mode,
      );
      expect(flat(getByTestId('ib')).backgroundColor).toBe(expected[variant].bg);
      expect(glyphIn(getByTestId('ib')).props.stroke).toBe(expected[variant].glyph);
      await unmount();
    }
  });

  it('glyph size follows the size token', async () => {
    const glyphSize = async (size: IconButtonSize) => {
      const { container, unmount } = await renderIconButton(
        <IconButton icon={icons.Plus} accessibilityLabel="Add" size={size} onPress={jest.fn()} />,
      );
      const value = glyphIn(container).props.width;
      await unmount();
      return value;
    };
    expect(await glyphSize('sm')).toBe(20);
    expect(await glyphSize('md')).toBe(24);
    expect(await glyphSize('lg')).toBe(24);
  });

  it('disabled and loading: state announced, press blocked', async () => {
    const onPress = jest.fn();
    const disabled = await renderIconButton(
      <IconButton testID="ib" icon={icons.X} accessibilityLabel="Close" disabled onPress={onPress} />,
    );
    expect(disabled.getByTestId('ib').props.accessibilityState).toEqual({
      disabled: true,
      busy: false,
    });
    expect(flat(disabled.getByTestId('ib')).opacity).toBe(0.5);
    await fireEvent.press(disabled.getByTestId('ib'));
    expect(onPress).not.toHaveBeenCalled();

    const loading = await renderIconButton(
      <IconButton testID="ib" icon={icons.X} accessibilityLabel="Close" loading onPress={onPress} />,
    );
    expect(loading.getByTestId('ib-spinner')).toBeTruthy();
    expect(loading.getByTestId('ib').props.accessibilityState).toEqual({
      disabled: true,
      busy: true,
    });
    await fireEvent.press(loading.getByTestId('ib'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('empty/whitespace accessibilityLabel throws in dev', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await renderIconButton(<IconButton icon={icons.X} accessibilityLabel="" onPress={jest.fn()} />);
    }).rejects.toThrow(/non-empty/);
    await expect(async () => {
      await renderIconButton(<IconButton icon={icons.X} accessibilityLabel=" " onPress={jest.fn()} />);
    }).rejects.toThrow(/non-empty/);
    // Zero-width space survives trim() but names nothing (#229 round 2).
    await expect(async () => {
      await renderIconButton(
        <IconButton icon={icons.X} accessibilityLabel={'\u200b'} onPress={jest.fn()} />,
      );
    }).rejects.toThrow(/non-empty/);
    spy.mockRestore();
  });

  it('caller style cannot shrink the box below 44pt', async () => {
    const bad = (
      // @ts-expect-error width is not part of the layout escape hatch
      <IconButton icon={icons.X} accessibilityLabel="Close" onPress={jest.fn()} style={{ width: 10 }} />
    );
    expect(bad).toBeTruthy();
    const { getByTestId } = await renderIconButton(
      <IconButton
        testID="ib"
        icon={icons.X}
        accessibilityLabel="Close"
        onPress={jest.fn()}
        style={{ width: 10, height: 10, minWidth: 10, minHeight: 10 } as never}
      />,
    );
    const style = flat(getByTestId('ib'));
    expect(style.width).toBeGreaterThanOrEqual(44);
    expect(style.height).toBeGreaterThanOrEqual(44);
    expect(style.minWidth).toBeGreaterThanOrEqual(44);
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
  });

  it('cast transform/max dims cannot shrink the box, pressed scale still wins', async () => {
    const { getByTestId } = await renderIconButton(
      <IconButton
        testID="ib"
        icon={icons.X}
        accessibilityLabel="Close"
        onPress={jest.fn()}
        style={{ transform: [{ scale: 0.1 }], maxWidth: 10, maxHeight: 10 } as never}
      />,
    );
    const style = flat(getByTestId('ib'));
    expect(style.transform).toBeUndefined();
    expect(style.maxWidth).toBeUndefined();
    expect(style.maxHeight).toBeUndefined();
    await pressIn(getByTestId('ib'));
    expect(flat(getByTestId('ib')).transform).toEqual([{ scale: 0.98 }]);
  });

  it('per-side border siblings do not typecheck; every omitted key is cast-clamped', async () => {
    // #229 round 3 probe: borderLeftWidth compiled with no cast.
    const bad = (
      // @ts-expect-error per-side border width is variant-owned
      <IconButton icon={icons.X} accessibilityLabel="Close" onPress={jest.fn()} style={{ borderLeftWidth: 0 }} />
    );
    const bad2 = (
      // @ts-expect-error per-side border color is variant-owned
      <IconButton icon={icons.X} accessibilityLabel="Close" onPress={jest.fn()} style={{ borderEndColor: 'red' }} />
    );
    const bad3 = (
      // @ts-expect-error shadow contradicts the flat variant (D6)
      <IconButton icon={icons.X} accessibilityLabel="Close" onPress={jest.fn()} style={{ shadowOpacity: 1 }} />
    );
    const ok = (
      <IconButton icon={icons.X} accessibilityLabel="Close" onPress={jest.fn()} style={{ display: 'none', marginTop: 4 }} />
    );
    expect(bad && bad2 && bad3 && ok).toBeTruthy();
    const sentinel = Object.fromEntries(
      ICON_BUTTON_OMITTED_STYLE_KEYS.map((key) => [key, 999]),
    );
    const { getByTestId } = await renderIconButton(
      <IconButton
        testID="ib"
        icon={icons.X}
        accessibilityLabel="Close"
        onPress={jest.fn()}
        style={{ ...sentinel, marginTop: 7 } as never}
      />,
    );
    const style = flat(getByTestId('ib')) as Record<string, unknown>;
    for (const key of ICON_BUTTON_OMITTED_STYLE_KEYS) {
      expect(style[key]).not.toBe(999);
    }
    expect(style.borderLeftWidth).toBeUndefined();
    expect(style.borderWidth).toBe(1);
    expect(style.marginTop).toBe(7);
  });

  it('pressed feedback is scale-only, opacity stays 1', async () => {
    const { getByTestId } = await renderIconButton(
      <IconButton testID="ib" icon={icons.X} accessibilityLabel="Close" onPress={jest.fn()} />,
    );
    await pressIn(getByTestId('ib'));
    const pressed = flat(getByTestId('ib'));
    expect(pressed.transform).toEqual([{ scale: 0.98 }]);
    expect(pressed.opacity).toBe(1);
  });

  it('directional glyph mirrors in RTL only', async () => {
    const rtl = await renderIconButton(
      <IconButton icon={icons.ChevronRight} accessibilityLabel="Next" directional onPress={jest.fn()} />,
      'light',
      'rtl',
    );
    // Flip lives on the Icon wrapper View, never on the glyph/Svg tree.
    expect(JSON.stringify(glyphIn(rtl.container).props.style ?? {})).not.toContain('scaleX');
    const flipped = rtl.container.queryAll(
      (node) => (JSON.stringify(node.props?.style ?? {}) ?? '').includes('scaleX'),
    );
    expect(flipped.length).toBeGreaterThan(0);
    const ltr = await renderIconButton(
      <IconButton icon={icons.ChevronRight} accessibilityLabel="Next" directional onPress={jest.fn()} />,
      'light',
      'ltr',
    );
    expect(
      ltr.container.queryAll((node) => (JSON.stringify(node.props?.style ?? {}) ?? '').includes('scaleX')),
    ).toHaveLength(0);
  });

  it('light/dark x LTR/RTL smoke', async () => {
    for (const { mode, colors } of SCHEMES) {
      for (const direction of ['ltr', 'rtl'] as const) {
        const { container, getByTestId, unmount } = await renderIconButton(
          <IconButton
            testID="ib"
            icon={icons.ChevronRight}
            accessibilityLabel="Next"
            variant="secondary"
            directional
            onPress={jest.fn()}
          />,
          mode,
          direction,
        );
        expect(flat(getByTestId('ib')).backgroundColor).toBe(colors.surface);
        expect(glyphIn(container).props.stroke).toBe(colors.text);
        expect(JSON.stringify(glyphIn(container).props.style ?? {})).not.toContain('scaleX');
        const flipped = container.queryAll((node) =>
          (JSON.stringify(node.props?.style ?? {}) ?? '').includes('scaleX'),
        );
        expect(flipped.length > 0).toBe(direction === 'rtl');
        await unmount();
      }
    }
  });
});
