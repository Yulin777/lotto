import { act, fireEvent, render } from '@testing-library/react-native';
import { AccessibilityInfo, Modal, StyleSheet, Text, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, lightColors, type ThemeMode } from '../index';
import { Sheet } from './Sheet';
import * as SheetStories from './Sheet.stories';
import { resetReduceMotionState } from './useReduceMotion';

async function renderSheet(ui: React.ReactElement, mode: ThemeMode = 'light', direction: 'ltr' | 'rtl' = 'ltr') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()} direction={direction}>
      {ui}
    </ThemeProvider>,
  );
}
// v14 renders host elements only: the Modal component is the Modal host it
// renders, and the props these specs pin (visible, transparent, animationType,
// onRequestClose) survive onto it. Pinned to a single node — a second modal
// would mean the sheet mounted twice.
const modalIn = (r: Awaited<ReturnType<typeof render>>) => {
  const nodes = r.container.queryAll((node) => node.type === 'Modal');
  expect(nodes).toHaveLength(1);
  return nodes[0];
};

const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;

const sheet = (props: Partial<React.ComponentProps<typeof Sheet>> = {}) => (
  <Sheet testID="s" visible onClose={jest.fn()} accessibilityLabel="Delete this set?" {...props}>
    <Text>Body</Text>
  </Sheet>
);

describe('design-system Sheet', () => {
  beforeEach(resetReduceMotionState);

  let removeSubscription: jest.Mock;
  let announce: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    removeSubscription = jest.fn();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockImplementation(() => ({ remove: removeSubscription }) as never);
    announce = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('bottom shell parity values in %s: overlay backdrop, surface, xl top radius', async (mode, colors) => {
    const r = await renderSheet(sheet(), mode);
    await act(async () => {});
    const backdrop = flat(r.getByTestId('s-backdrop'));
    expect(backdrop.flex).toBe(1);
    expect(backdrop.backgroundColor).toBe(colors.overlay);
    expect(backdrop.justifyContent).toBe('flex-end');
    const container = r.getByTestId('s');
    const s = flat(container);
    expect(s.backgroundColor).toBe(colors.surface);
    expect(s.borderColor).toBe(colors.border);
    expect(s.borderTopWidth).toBe(1);
    expect(s.borderTopStartRadius).toBe(20);
    expect(s.borderTopEndRadius).toBe(20);
    expect(s.paddingTop).toBe(16);
    expect(s.paddingBottom).toBe(16);
    expect(s.paddingStart).toBe(16);
    expect(s.paddingEnd).toBe(16);
    expect(s.elevation).toBeUndefined();
    expect(s.shadowOpacity).toBeUndefined();
    expect(s.shadowRadius).toBeUndefined();
    expect(s.shadowOffset).toBeUndefined();
    expect(s.shadowColor).toBeUndefined();
    expect(s.maxHeight).toBe('100%');
    expect(backdrop.alignItems).toBe('stretch');
    expect(container.props.accessibilityViewIsModal).toBe(true);
    expect(container.props.accessibilityLabel).toBe('Delete this set?');
    const modal = modalIn(r);
    expect(modal.props.visible).toBe(true);
    expect(modal.props.transparent).toBe(true);
    expect(modal.props.animationType).toBe('fade');
    await r.unmount();
  });

  it('backdrop press and onRequestClose dismiss; inner press does not', async () => {
    const onClose = jest.fn();
    const r = await renderSheet(sheet({ onClose }));
    await act(async () => {});
    await fireEvent.press(r.getByTestId('s'));
    expect(onClose).not.toHaveBeenCalled();
    await fireEvent.press(r.getByTestId('s-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
    modalIn(r).props.onRequestClose();
    expect(onClose).toHaveBeenCalledTimes(2);
    await r.unmount();
  });

  it('dismissOnBackdropPress off: backdrop inert, close button dismisses', async () => {
    const onClose = jest.fn();
    const r = await renderSheet(
      sheet({ onClose, dismissOnBackdropPress: false, closeLabel: 'Close' }),
    );
    await act(async () => {});
    await fireEvent.press(r.getByTestId('s-backdrop'));
    expect(onClose).not.toHaveBeenCalled();
    const close = r.getByTestId('s-close');
    expect(close.props.accessibilityLabel).toBe('Close');
    expect(close.props.accessibilityRole).toBe('button');
    await fireEvent.press(close);
    expect(onClose).toHaveBeenCalledTimes(1);
    await r.unmount();
  });

  it('backdropLabel makes the backdrop a labelled button; default hidden', async () => {
    const labelled = await renderSheet(sheet({ backdropLabel: 'Cancel' }));
    await act(async () => {});
    expect(labelled.getByTestId('s-backdrop').props.accessible).toBe(true);
    expect(labelled.getByTestId('s-backdrop').props.accessibilityRole).toBe('button');
    expect(labelled.getByTestId('s-backdrop').props.accessibilityLabel).toBe('Cancel');
    await labelled.unmount();
    const plain = await renderSheet(sheet());
    await act(async () => {});
    expect(plain.getByTestId('s-backdrop').props.accessible).toBe(false);
    expect(plain.getByTestId('s-backdrop').props.accessibilityRole).toBeUndefined();
    await plain.unmount();
  });

  it('center placement: xxl backdrop inset, lg radius, full border, RTL direction', async () => {
    const r = await renderSheet(sheet({ placement: 'center' }), 'dark', 'rtl');
    await act(async () => {});
    const backdrop = flat(r.getByTestId('s-backdrop'));
    expect(backdrop.justifyContent).toBe('center');
    expect(backdrop.alignItems).toBe('center');
    expect(backdrop.paddingHorizontal).toBe(32);
    expect(backdrop.paddingVertical).toBe(32);
    expect(backdrop.direction).toBe('rtl');
    const s = flat(r.getByTestId('s'));
    expect(s.borderRadius).toBe(16);
    expect(s.borderWidth).toBe(1);
    expect(s.maxHeight).toBe('100%');
    expect(s.direction).toBe('rtl');
    await r.unmount();
  });

  it('reduced motion on (or unknown) means no fade; known-off fades', async () => {
    let resolveRead: ((v: boolean) => void) | undefined;
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockImplementation(() => new Promise<boolean>((res) => { resolveRead = res; }));
    const r = await renderSheet(sheet());
    // Unknown yet: no animation, so a reduced-motion user opening
    // the sheet immediately never sees a fade.
    expect(modalIn(r).props.animationType).toBe('none');
    await act(async () => resolveRead?.(true));
    expect(modalIn(r).props.animationType).toBe('none');
    await r.unmount();

    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const off = await renderSheet(sheet());
    await act(async () => {});
    expect(modalIn(off).props.animationType).toBe('fade');
    await off.unmount();
  });

  it('announces the label on the open transition only', async () => {
    const wrap = (visible: boolean) => (
      <ThemeProvider mode="light" onModeChange={jest.fn()}>
        {sheet({ visible })}
      </ThemeProvider>
    );
    const r = await render(wrap(false));
    await act(async () => {});
    expect(announce).not.toHaveBeenCalled();
    await r.rerender(wrap(true));
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Delete this set?');
    await r.rerender(wrap(true));
    expect(announce).toHaveBeenCalledTimes(1);
    await r.rerender(wrap(false));
    await r.rerender(wrap(true));
    expect(announce).toHaveBeenCalledTimes(2);
    await r.unmount();
  });

  it('padding none + bottomInset compose; elevated applies shadow.sheet', async () => {
    const r = await renderSheet(sheet({ padding: 'none', bottomInset: 34, elevated: true }));
    await act(async () => {});
    const s = flat(r.getByTestId('s'));
    expect(s.paddingTop).toBe(0);
    expect(s.paddingBottom).toBe(34);
    expect(s.elevation).toBe(8);
    expect(s.shadowOpacity).toBe(0.16);
    expect(s.shadowRadius).toBe(24);
    expect(s.shadowOffset).toEqual({ width: 0, height: 8 });
    await r.unmount();
  });

  it('cast style cannot restyle the shell; margins stay caller layout', async () => {
    const r = await renderSheet(
      sheet({
        style: {
          backgroundColor: 'red',
          borderTopStartRadius: 0,
          paddingTop: 99,
          opacity: 0.2,
          marginTop: 12,
          pointerEvents: 'none',
          position: 'absolute',
          top: 0,
          zIndex: 99,
          flex: 1,
          alignSelf: 'flex-start',
          maxHeight: '80%',
        } as never,
      }),
    );
    await act(async () => {});
    const s = flat(r.getByTestId('s'));
    expect(s.backgroundColor).toBe(lightColors.surface);
    expect(s.borderTopStartRadius).toBe(20);
    expect(s.paddingTop).toBe(16);
    expect(s.opacity).toBe(1);
    expect(s.marginTop).toBe(12);
    // Placement invariants (DS-7 review): cast keys are clamped,
    // maxHeight comes from the prop, never silently overridden.
    expect(s.pointerEvents).toBeUndefined();
    expect(s.position).toBeUndefined();
    expect(s.top).toBeUndefined();
    expect(s.zIndex).toBeUndefined();
    expect(s.flex).toBeUndefined();
    expect(s.alignSelf).toBeUndefined();
    expect(s.maxHeight).toBe('100%');
    await r.unmount();
  });

  it('empty label and bad bottomInset throw in dev', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await renderSheet(sheet({ accessibilityLabel: '  ' }));
    }).rejects.toThrow(/non-empty/);
    await expect(async () => {
      await renderSheet(sheet({ bottomInset: -1 }));
    }).rejects.toThrow(/non-negative/);
    spy.mockRestore();
  });

  it('invalid maxHeight throws in dev (non-positive, >100%, NaN)', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    for (const maxHeight of ['0%', -1, 0, '101%', Number.NaN] as const) {
      await expect(async () => {
        await renderSheet(sheet({ maxHeight }));
      }).rejects.toThrow(
        /maxHeight must be a positive number or a percentage up to 100%/,
      );
    }
    spy.mockRestore();
  });

  it('production: invalid maxHeight falls back to 100% with a warning', async () => {
    const dev = (globalThis as { __DEV__?: boolean }).__DEV__;
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      for (const maxHeight of ['101%', -1, Number.NaN] as const) {
        const r = await renderSheet(sheet({ maxHeight }));
        await act(async () => {});
        expect(flat(r.getByTestId('s')).maxHeight).toBe('100%');
        await r.unmount();
      }
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('Sheet: maxHeight'));
      // A valid cap is untouched in production too.
      const ok = await renderSheet(sheet({ maxHeight: 300 }));
      await act(async () => {});
      expect(flat(ok.getByTestId('s')).maxHeight).toBe(300);
      await ok.unmount();
    } finally {
      (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
      warn.mockRestore();
    }
  });

  it('maxHeight prop caps the sheet; typed width/maxWidth style still applies', async () => {
    const r = await renderSheet(
      sheet({ placement: 'center', maxHeight: '80%', style: { width: 300, maxWidth: 310 } }),
    );
    await act(async () => {});
    const s = flat(r.getByTestId('s'));
    expect(s.maxHeight).toBe('80%');
    expect(s.width).toBe(300);
    expect(s.maxWidth).toBe(310);
    await r.unmount();
  });

  it('gap prop spaces children; bottomInset composes with default padding, ignored in center', async () => {
    const r = await renderSheet(sheet({ gap: 'md', bottomInset: 34 }));
    await act(async () => {});
    const s = flat(r.getByTestId('s'));
    expect(s.gap).toBe(12);
    expect(s.paddingBottom).toBe(16 + 34);
    await r.unmount();
    const c = await renderSheet(sheet({ placement: 'center', bottomInset: 34 }));
    await act(async () => {});
    expect(flat(c.getByTestId('s')).paddingBottom).toBe(16);
    await c.unmount();
  });

  it('scroll: children in a bounded ScrollView, bottom pad on content, close row fixed', async () => {
    const r = await renderSheet(
      sheet({ scroll: true, maxHeight: '80%', gap: 'sm', bottomInset: 34, closeLabel: 'Close' }),
    );
    await act(async () => {});
    const s = flat(r.getByTestId('s'));
    expect(s.maxHeight).toBe('80%');
    expect(s.paddingBottom).toBe(0);
    const scrollView = r.getByTestId('s-scroll');
    expect(flat(scrollView).flexShrink).toBe(1);
    const content = StyleSheet.flatten(scrollView.props.contentContainerStyle) as ViewStyle;
    expect(content.paddingBottom).toBe(16 + 34);
    expect(content.gap).toBe(8);
    expect(r.getByTestId('s-close')).toBeTruthy();
    await r.unmount();
  });

  it('RTL: close row aligns to the logical end under rtl direction', async () => {
    const r = await renderSheet(sheet({ closeLabel: 'Close' }), 'light', 'rtl');
    await act(async () => {});
    expect(flat(r.getByTestId('s')).direction).toBe('rtl');
    expect(flat(r.getByTestId('s-close-row')).alignItems).toBe('flex-end');
    await r.unmount();
  });

  it('announces when mounting already-visible', async () => {
    const r = await renderSheet(sheet({ visible: true }));
    await act(async () => {});
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Delete this set?');
    await r.unmount();
  });

  it('backdropLabel + dismiss off throws in dev; dismiss off alone dev-warns once', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await renderSheet(sheet({ backdropLabel: 'Cancel', dismissOnBackdropPress: false }));
    }).rejects.toThrow(/does nothing/);
    spy.mockRestore();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const r = await renderSheet(sheet({ dismissOnBackdropPress: false }));
    await act(async () => {});
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('labelled way out'));
    await r.unmount();
    warn.mockRestore();
  });

  it('empty close/backdrop labels throw in dev', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await renderSheet(sheet({ closeLabel: ' ' }));
    }).rejects.toThrow(/non-empty/);
    await expect(async () => {
      await renderSheet(sheet({ backdropLabel: '' }));
    }).rejects.toThrow(/non-empty/);
    spy.mockRestore();
  });

  it('production: invalid bottomInset clamps to 0, dead backdrop semantics dropped', async () => {
    const dev = (globalThis as { __DEV__?: boolean }).__DEV__;
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const r = await renderSheet(
        sheet({ bottomInset: Number.NaN, backdropLabel: 'Cancel', dismissOnBackdropPress: false }),
      );
      await act(async () => {});
      expect(flat(r.getByTestId('s')).paddingBottom).toBe(16);
      expect(r.getByTestId('s-backdrop').props.accessible).toBe(false);
      expect(r.getByTestId('s-backdrop').props.accessibilityRole).toBeUndefined();
      await r.unmount();
    } finally {
      (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
      warn.mockRestore();
    }
  });

  it('rejected reduced-motion read settles as reduced (no fade, no unhandled rejection)', async () => {
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockRejectedValue(new Error('unavailable'));
    const r = await renderSheet(sheet());
    await act(async () => {});
    expect(modalIn(r).props.animationType).toBe('none');
    await r.unmount();
  });

  it('story cells render real sheets: bottom open, center/close/scroll via buttons', async () => {
    const Decorator = SheetStories.Placements.decorators[0];
    const r = await render(Decorator(SheetStories.Placements.render));
    await act(async () => {});
    // Bottom cell starts open: surface + heading rendered.
    expect(r.getByTestId('story-bottom-sheet')).toBeTruthy();
    expect(r.getByText('Bottom sheet')).toBeTruthy();
    await fireEvent.press(r.getByText('Done'));
    await fireEvent.press(r.getByText('Open centered sheet'));
    await act(async () => {});
    expect(flat(r.getByTestId('story-center-sheet')).borderRadius).toBe(16);
    expect(r.getByText('Centered sheet')).toBeTruthy();
    await fireEvent.press(r.getByText('Done'));
    await fireEvent.press(r.getByText('Open sheet with close button'));
    await act(async () => {});
    expect(r.getByTestId('story-close-sheet-close')).toBeTruthy();
    expect(flat(r.getByTestId('story-close-sheet')).elevation).toBe(8);
    await fireEvent.press(r.getByTestId('story-close-sheet-close'));
    await fireEvent.press(r.getByText('Open tall scrolling sheet'));
    await act(async () => {});
    expect(r.getByTestId('story-scroll-sheet-scroll')).toBeTruthy();
    expect(flat(r.getByTestId('story-scroll-sheet')).maxHeight).toBe('80%');
    await r.unmount();
  });
});
