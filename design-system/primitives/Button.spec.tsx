import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import {
  ThemeProvider,
  darkColors,
  icons,
  lightColors,
  type Direction,
  type ThemeMode,
} from '../index';
import { Button, type ButtonSize, type ButtonVariant } from './Button';
import { Icon } from './Icon';
import { BUTTON_OMITTED_STYLE_KEYS } from './layoutStyle';
import { Text } from './Text';

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'ghost', 'destructive'];
const SIZES: ButtonSize[] = ['sm', 'md', 'lg'];
const SCHEMES = [
  { mode: 'light', colors: lightColors },
  { mode: 'dark', colors: darkColors },
] as const;

async function renderButton(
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

function flat(node: { props: { style?: unknown } }): ViewStyle {
  return StyleSheet.flatten(node.props.style as ViewStyle) as ViewStyle;
}

/** WCAG contrast ratio, computed from token hex values. */
// v14 renders host elements only, so the Pressable's style function is not in
// the tree any more. Pressing the host in flips the state that function
// receives, so these specs assert the resolved style — the same style, read one
// layer lower, and only while the press is actually happening.
const touchEvent = { persist: () => {}, nativeEvent: {}, currentTarget: null, target: null } as never;
const pressIn = async (node: Parameters<typeof fireEvent>[0]) =>
  fireEvent(node, 'responderGrant', touchEvent);
const pressOut = async (node: Parameters<typeof fireEvent>[0]) =>
  fireEvent(node, 'responderRelease', touchEvent);

function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16) / 255);
    const lin = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('design-system Button', () => {
  it.each(SCHEMES)('variant fills/borders/label tones in $mode', async ({ mode, colors }) => {
    const expected: Record<ButtonVariant, { bg: string; border: string; label: string }> = {
      primary: { bg: colors.primary, border: colors.primary, label: colors.primaryText },
      secondary: { bg: colors.surface, border: colors.borderStrong, label: colors.text },
      ghost: { bg: 'transparent', border: 'transparent', label: colors.accent },
      destructive: { bg: colors.dangerSubtle, border: colors.danger, label: colors.danger },
    };
    for (const variant of VARIANTS) {
      const { getByTestId, getByText, unmount } = await renderButton(
        <Button testID="b" variant={variant} onPress={jest.fn()}>
          {variant}
        </Button>,
        mode,
      );
      const style = flat(getByTestId('b'));
      expect(style.backgroundColor).toBe(expected[variant].bg);
      expect(style.borderColor).toBe(expected[variant].border);
      expect(style.borderWidth).toBe(1);
      expect((flat(getByText(variant)) as TextStyle).color).toBe(expected[variant].label);
      await unmount();
    }
  });

  it('every variant label meets WCAG AA on its fill, both schemes', () => {
    for (const { colors } of SCHEMES) {
      expect(contrast(colors.primaryText, colors.primary)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.danger, colors.dangerSubtle)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.text, colors.surface)).toBeGreaterThanOrEqual(4.5);
      // Ghost label sits on the app background.
      expect(contrast(colors.accent, colors.bg)).toBeGreaterThanOrEqual(4.5);
    }
    // Positive control: the rejected ghost label (brand primary) really
    // does fail AA in dark, so the assertions above can fail.
    expect(contrast(darkColors.primary, darkColors.bg)).toBeLessThan(4.5);
  });

  it('guarantees a >=44pt target at every size', async () => {
    for (const size of SIZES) {
      const { getByTestId, unmount } = await renderButton(
        <Button testID="b" size={size} onPress={jest.fn()}>
          OK
        </Button>,
      );
      const style = flat(getByTestId('b'));
      expect(style.minHeight).toBeGreaterThanOrEqual(44);
      expect(style.minWidth).toBeGreaterThanOrEqual(44);
      await unmount();
    }
  });

  it('a11y: role button, label derived from string children, press fires', async () => {
    const onPress = jest.fn();
    const { getByRole } = await renderButton(<Button onPress={onPress}>Save set</Button>);
    const button = getByRole('button', { name: 'Save set' });
    expect(button.props.accessibilityState).toEqual({ disabled: false, busy: false });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('element children without a label do not typecheck', () => {
    const bad = (
      // @ts-expect-error accessibilityLabel is required with element children
      <Button onPress={jest.fn()}>
        <Text>Add</Text>
      </Button>
    );
    expect(bad).toBeTruthy();
  });

  it('explicit accessibilityLabel wins over the string label', async () => {
    const { getByRole } = await renderButton(
      <Button onPress={jest.fn()} accessibilityLabel="Save this set">
        Save
      </Button>,
    );
    expect(getByRole('button', { name: 'Save this set' })).toBeTruthy();
  });

  it('disabled: state announced, press blocked, dimmed', async () => {
    const onPress = jest.fn();
    const { getByTestId } = await renderButton(
      <Button testID="b" disabled onPress={onPress}>
        Save
      </Button>,
    );
    const button = getByTestId('b');
    expect(button.props.accessibilityState).toEqual({ disabled: true, busy: false });
    expect(flat(button).opacity).toBe(0.5);
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('loading: spinner shown, busy+disabled state, press blocked, label kept', async () => {
    const onPress = jest.fn();
    const { getByTestId, getByText } = await renderButton(
      <Button testID="b" loading onPress={onPress}>
        Saving
      </Button>,
    );
    expect(getByTestId('b-spinner')).toBeTruthy();
    expect(getByText('Saving')).toBeTruthy();
    expect(getByTestId('b').props.accessibilityState).toEqual({ disabled: true, busy: true });
    await fireEvent.press(getByTestId('b'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('pressed feedback is scale-only, preserving AA label contrast', async () => {
    const { getByTestId, rerender } = await renderButton(
      <Button testID="b" onPress={jest.fn()}>Save</Button>,
    );
    expect(flat(getByTestId('b')).transform).toBeUndefined();
    await pressIn(getByTestId('b'));
    const pressed = flat(getByTestId('b'));
    expect(pressed.transform).toEqual([{ scale: 0.98 }]);
    expect(pressed.opacity).toBe(1);
    await pressOut(getByTestId('b'));
    await rerender(
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        <Button testID="b" disabled onPress={jest.fn()}>
          Save
        </Button>
      </ThemeProvider>,
    );
    await pressIn(getByTestId('b'));
    const disabledPressed = flat(getByTestId('b'));
    expect(disabledPressed.transform).toBeUndefined();
    expect(disabledPressed.opacity).toBe(0.5);
    // Positive control: the old whole-button opacity 0.85 really did
    // drop primary/destructive below AA when composited toward bg, so
    // pinning pressed opacity to 1 is load-bearing.
    const composite = (fg: string, bg: string, alpha: number) => {
      const parse = (hex: string) => [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16));
      const [f, b] = [parse(fg), parse(bg)];
      return `#${f.map((v, i) => Math.round(v * alpha + b[i] * (1 - alpha)).toString(16).padStart(2, '0')).join('')}`;
    };
    for (const { colors } of SCHEMES) {
      const label = composite(colors.primaryText, colors.bg, 0.85);
      const fill = composite(colors.primary, colors.bg, 0.85);
      expect(contrast(label, fill)).toBeLessThan(4.5);
      // Pressed (scale-only) contrast equals resting AA contrast.
      expect(contrast(colors.primaryText, colors.primary)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('empty accessible names throw in dev when no fallback exists', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await renderButton(<Button onPress={jest.fn()}>{''}</Button>);
    }).rejects.toThrow(
      /non-empty/,
    );
    // Zero-width space survives trim() but names nothing (#229 round 2).
    await expect(async () => {
      await renderButton(<Button onPress={jest.fn()}>{'\u200b'}</Button>);
    }).rejects.toThrow(
      /non-empty/,
    );
    await expect(async () => {
      await renderButton(
        <Button onPress={jest.fn()} accessibilityLabel=" ">
          <Text>Save</Text>
        </Button>,
      );
    }).rejects.toThrow(/non-empty/);
    spy.mockRestore();
  });

  it('empty/zero-width explicit label falls back to the string label', async () => {
    // t(missingKey) shape: explicit label resolves empty, derived label
    // must win instead of shipping a nameless control.
    for (const accessibilityLabel of ['', ' ', '\u200b', '\ufeff']) {
      const { getByRole, unmount } = await renderButton(
        <Button onPress={jest.fn()} accessibilityLabel={accessibilityLabel}>
          Save
        </Button>,
      );
      expect(getByRole('button', { name: 'Save' })).toBeTruthy();
      await unmount();
    }
  });

  it('caller style cannot shrink the target or recolor the variant', async () => {
    const bad = (
      // @ts-expect-error minHeight is not part of the layout escape hatch
      <Button onPress={jest.fn()} style={{ minHeight: 10 }}>
        x
      </Button>
    );
    expect(bad).toBeTruthy();
    const { getByTestId } = await renderButton(
      <Button
        testID="b"
        onPress={jest.fn()}
        style={{ minHeight: 10, minWidth: 10, backgroundColor: 'red' } as never}
      >
        Save
      </Button>,
    );
    const style = flat(getByTestId('b'));
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
    expect(style.minWidth).toBeGreaterThanOrEqual(44);
    expect(style.backgroundColor).toBe(lightColors.primary);
  });

  it('cast transform/max dims cannot shrink the target, pressed scale still wins', async () => {
    const { getByTestId } = await renderButton(
      <Button
        testID="b"
        onPress={jest.fn()}
        style={{ transform: [{ scale: 0.1 }], maxHeight: 10, maxWidth: 10 } as never}
      >
        Save
      </Button>,
    );
    const style = flat(getByTestId('b'));
    expect(style.transform).toBeUndefined();
    expect(style.maxHeight).toBeUndefined();
    expect(style.maxWidth).toBeUndefined();
    // Resting state already asserted above (cast transform clamped away), so
    // this pins the pressed scale only.
    await pressIn(getByTestId('b'));
    expect(flat(getByTestId('b')).transform).toEqual([{ scale: 0.98 }]);
  });

  it('per-side border/shadow siblings do not typecheck; every omitted key is cast-clamped', async () => {
    // #229 round 3 probe: these compiled with no cast and survived.
    const bad = (
      // @ts-expect-error per-side border width is variant-owned
      <Button onPress={jest.fn()} style={{ borderTopWidth: 0 }}>x</Button>
    );
    const bad2 = (
      // @ts-expect-error per-side border color is variant-owned
      <Button onPress={jest.fn()} style={{ borderBottomColor: 'red' }}>x</Button>
    );
    const bad3 = (
      // @ts-expect-error corner radius is variant-owned
      <Button onPress={jest.fn()} style={{ borderTopLeftRadius: 0 }}>x</Button>
    );
    const bad4 = (
      // @ts-expect-error shadow/elevation contradict the flat variant (D6)
      <Button onPress={jest.fn()} style={{ elevation: 8 }}>x</Button>
    );
    const ok = (
      // display:none is legitimate conditional hiding, layout stays open.
      <Button onPress={jest.fn()} style={{ display: 'none', marginTop: 4 }}>x</Button>
    );
    expect(bad && bad2 && bad3 && bad4 && ok).toBeTruthy();
    // Exhaustive cast case: sentinel on EVERY omitted key, none survives.
    const sentinel = Object.fromEntries(
      BUTTON_OMITTED_STYLE_KEYS.map((key) => [key, 999]),
    );
    const { getByTestId } = await renderButton(
      <Button testID="b" onPress={jest.fn()} style={{ ...sentinel, marginTop: 7 } as never}>
        Save
      </Button>,
    );
    const style = flat(getByTestId('b')) as Record<string, unknown>;
    for (const key of BUTTON_OMITTED_STYLE_KEYS) {
      expect(style[key]).not.toBe(999);
    }
    expect(style.borderTopWidth).toBeUndefined();
    expect(style.borderBottomColor).toBeUndefined();
    expect(style.borderWidth).toBe(1);
    expect(style.marginTop).toBe(7); // layout escape hatch still works
  });

  it('nested Text inside Button inherits the outer Text tone, not the label tone', async () => {
    // #229 round-2 probe: labelTone-first precedence recolored the inner
    // Text to onPrimary; nearest ancestor Text must win. A plain Text
    // child still gets the label tone (covered above).
    const { getByText } = await renderButton(
      <Button onPress={jest.fn()} accessibilityLabel="x">
        <Text tone="danger">
          outer <Text>inner</Text>
        </Text>
      </Button>,
    );
    expect((flat(getByText(/outer/)) as TextStyle).color).toBe(lightColors.danger);
    expect((flat(getByText('inner')) as TextStyle).color).toBe(lightColors.danger);
    expect(lightColors.danger).not.toBe(lightColors.primaryText);
  });

  it('number children derive the label', async () => {
    const { getByRole } = await renderButton(<Button onPress={jest.fn()}>{42}</Button>);
    expect(getByRole('button', { name: '42' })).toBeTruthy();
  });

  it('loading spinner occupies the fixed icon slot (no layout shift)', async () => {
    const withIcon = await renderButton(
      <Button testID="b" onPress={jest.fn()} icon={<Icon icon={icons.Plus} size="sm" />}>
        Add
      </Button>,
    );
    const slotBefore = flat(withIcon.getByTestId('b-slot'));
    const loading = await renderButton(
      <Button testID="b" loading onPress={jest.fn()} icon={<Icon icon={icons.Plus} size="sm" />}>
        Add
      </Button>,
    );
    const slotDuring = flat(loading.getByTestId('b-slot'));
    expect(slotBefore.width).toBe(20); // md slot token
    expect(slotDuring.width).toBe(slotBefore.width);
    expect(slotDuring.height).toBe(slotBefore.height);
    expect(loading.getByTestId('b-spinner')).toBeTruthy();
  });

  it('icon slot and element children inherit the label tone by default', async () => {
    const { container, getByText } = await renderButton(
      <Button
        onPress={jest.fn()}
        accessibilityLabel="Add set"
        icon={<Icon icon={icons.Plus} size="sm" />}
      >
        <Text variant="body" weight="600">
          Add
        </Text>
      </Button>,
    );
    // v14 renders host elements only: the tone the slot hands the glyph is the
    // Svg's stroke now, pinned to one node so a second glyph cannot pass this.
    const glyphs = container.queryAll((node) => node.type === 'RNSVGSvgView');
    expect(glyphs).toHaveLength(1);
    expect(glyphs[0].props.stroke).toBe(lightColors.primaryText);
    expect((flat(getByText('Add')) as TextStyle).color).toBe(lightColors.primaryText);
  });

  it('composes icon slot and element children', async () => {
    const { container, getByText } = await renderButton(
      <Button
        onPress={jest.fn()}
        accessibilityLabel="Add set"
        icon={<Icon icon={icons.Plus} size="sm" tone="onPrimary" />}
      >
        <Text variant="body" tone="onPrimary">
          Add
        </Text>
      </Button>,
    );
    const glyphs = container.queryAll((node) => node.type === 'RNSVGSvgView');
    expect(glyphs).toHaveLength(1);
    expect(glyphs[0].props.width).toBe(16);
    expect(getByText('Add')).toBeTruthy();
  });

  it('light/dark x LTR/RTL smoke: fill, direction and label all apply', async () => {
    for (const { mode, colors } of SCHEMES) {
      for (const direction of ['ltr', 'rtl'] as const) {
        const { getByTestId, unmount } = await renderButton(
          <Button
            testID="b"
            onPress={jest.fn()}
            icon={<Icon icon={icons.ChevronRight} size="sm" tone="onPrimary" directional />}
          >
            Continue
          </Button>,
          mode,
          direction,
        );
        const style = flat(getByTestId('b'));
        expect(style.backgroundColor).toBe(colors.primary);
        expect(style.direction).toBe(direction);
        expect(getByTestId('b').props.accessibilityLabel).toBe('Continue');
        await unmount();
      }
    }
  });
});
