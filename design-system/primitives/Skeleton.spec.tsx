import { act, render } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, StyleSheet, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, lightColors, type ThemeMode } from '../index';
import { Skeleton } from './Skeleton';
import { resetReduceMotionState } from './useReduceMotion';

async function renderSkeleton(ui: React.ReactElement, mode: ThemeMode = 'light') {
  return await render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()}>
      {ui}
    </ThemeProvider>,
  );
}
type Rendered = Awaited<ReturnType<typeof render>>;
const host = (r: Rendered, testID: string) =>
  r.getByTestId(testID, { includeHiddenElements: true });
const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;

describe('design-system Skeleton', () => {
  beforeEach(resetReduceMotionState);

  let reduceMotionListener: ((enabled: boolean) => void) | undefined;
  let removeSubscription: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    reduceMotionListener = undefined;
    removeSubscription = jest.fn();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockImplementation((event, handler) => {
        if (event === 'reduceMotionChanged') {
          reduceMotionListener = handler as (enabled: boolean) => void;
        }
        return { remove: removeSubscription } as never;
      });
  });
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('rect default: full width, line height, skeleton token, decorative (%s)', async (mode, colors) => {
    const r = await renderSkeleton(<Skeleton testID="s" />, mode);
    await act(async () => {});
    const node = host(r, 's');
    const s = flat(node);
    expect(s.width).toBe('100%');
    expect(s.height).toBe(16);
    expect(s.backgroundColor).toBe(colors.skeleton);
    expect(s.borderRadius).toBe(8);
    expect(node.props.accessible).toBe(false);
    expect(node.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('circle is square pill-radius; explicit dims win; pill shape', async () => {
    const r = await renderSkeleton(
      <>
        <Skeleton testID="c" shape="circle" width={40} />
        <Skeleton testID="p" shape="pill" width="60%" height={12} />
      </>,
    );
    await act(async () => {});
    expect(flat(host(r, 'c')).width).toBe(40);
    expect(flat(host(r, 'c')).height).toBe(40);
    expect(flat(host(r, 'c')).borderRadius).toBe(999);
    expect(flat(host(r, 'p')).width).toBe('60%');
    expect(flat(host(r, 'p')).height).toBe(12);
  });

  it('static until reduced-motion read resolves; then pulses; toggling on stops', async () => {
    let resolveRead: ((v: boolean) => void) | undefined;
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockImplementation(() => new Promise<boolean>((res) => { resolveRead = res; }));
    const loopSpy = jest.spyOn(Animated, 'loop');
    const r = await renderSkeleton(<Skeleton testID="s" />);
    // Unknown yet: no loop, static opacity — a reduced-motion user
    // never sees a mount pulse.
    expect(loopSpy).not.toHaveBeenCalled();
    expect(flat(host(r, 's')).opacity).toBe(0.5);
    await act(async () => resolveRead?.(false));
    expect(loopSpy).toHaveBeenCalledTimes(1);
    const loopInstance = loopSpy.mock.results[0].value as Animated.CompositeAnimation;
    const stopSpy = jest.spyOn(loopInstance, 'stop');
    await act(async () => reduceMotionListener?.(true));
    expect(loopSpy).toHaveBeenCalledTimes(1);
    expect(stopSpy).toHaveBeenCalled();
    expect(flat(host(r, 's')).opacity).toBe(0.5);
    await r.unmount();
    expect(removeSubscription).toHaveBeenCalled();
  });

  it('starts static and never loops when reduced motion is already on', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const loopSpy = jest.spyOn(Animated, 'loop');
    const r = await renderSkeleton(<Skeleton testID="s" />);
    await act(async () => {});
    expect(loopSpy).not.toHaveBeenCalled();
    expect(flat(host(r, 's')).opacity).toBe(0.5);
  });

  it('many instances share one pulse loop', async () => {
    const loopSpy = jest.spyOn(Animated, 'loop');
    await renderSkeleton(
      <>
        <Skeleton testID="a" shape="circle" width={40} />
        <Skeleton testID="b" shape="circle" width={40} />
        <Skeleton testID="c" shape="circle" width={40} />
      </>,
    );
    await act(async () => {});
    expect(loopSpy).toHaveBeenCalledTimes(1);
    const reduceMotionSubs = (AccessibilityInfo.addEventListener as jest.Mock).mock.calls.filter(
      ([event]) => event === 'reduceMotionChanged',
    );
    expect(reduceMotionSubs).toHaveLength(1);
  });

  it('circle percentage width uses aspectRatio, not a cross-axis height; bad dims throw', async () => {
    const r = await renderSkeleton(<Skeleton testID="s" shape="circle" width="50%" />);
    await act(async () => {});
    const s = flat(host(r, 's'));
    expect(s.width).toBe('50%');
    expect(s.height).toBeUndefined();
    expect(s.aspectRatio).toBe(1);
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(async () => {
      await renderSkeleton(<Skeleton width={-4} />);
    }).rejects.toThrow(/non-negative/);
    await expect(async () => {
      await renderSkeleton(<Skeleton height={Number.NaN} />);
    }).rejects.toThrow(/non-negative/);
    spy.mockRestore();
  });

  it('reduceMotionChanged before initial read resolves wins over stale promise', async () => {
    let resolveRead: ((v: boolean) => void) | undefined;
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockImplementation(() => new Promise<boolean>((res) => { resolveRead = res; }));
    const loopSpy = jest.spyOn(Animated, 'loop');
    const r = await renderSkeleton(<Skeleton testID="s" />);
    await act(async () => reduceMotionListener?.(true));
    await act(async () => resolveRead?.(false));
    expect(loopSpy).not.toHaveBeenCalled();
    expect(flat(host(r, 's')).opacity).toBe(0.5);
  });

  it('circle percentage height mirrors via aspectRatio', async () => {
    const r = await renderSkeleton(<Skeleton testID="s" shape="circle" height="50%" />);
    await act(async () => {});
    const s = flat(host(r, 's'));
    expect(s.height).toBe('50%');
    expect(s.width).toBeUndefined();
    expect(s.aspectRatio).toBe(1);
  });

  it('stale initial read from a torn-down generation cannot settle the fresh flag', async () => {
    const resolvers: ((v: boolean) => void)[] = [];
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockImplementation(() => new Promise<boolean>((res) => { resolvers.push(res); }));
    const loopSpy = jest.spyOn(Animated, 'loop');
    const first = await renderSkeleton(<Skeleton testID="a" />);
    await first.unmount();
    const second = await renderSkeleton(<Skeleton testID="b" />);
    expect(resolvers).toHaveLength(2);
    // Stale first-generation read resolves false; fresh read says
    // reduced motion is on. The stale result must be ignored.
    await act(async () => resolvers[0](false));
    await act(async () => resolvers[1](true));
    expect(loopSpy).not.toHaveBeenCalled();
    expect(flat(host(second, 'b')).opacity).toBe(0.5);
  });

  it('cast style cannot resize or recolor the placeholder', async () => {
    const r = await renderSkeleton(
      <Skeleton
        testID="s"
        width={120}
        height={20}
        style={{ width: 999, backgroundColor: 'red', flexGrow: 1, marginTop: 99 } as never}
      />,
    );
    await act(async () => {});
    const s = flat(host(r, 's'));
    expect(s.width).toBe(120);
    expect(s.height).toBe(20);
    expect(s.backgroundColor).toBe(lightColors.skeleton);
    expect(s.flexGrow).toBeUndefined();
    expect(s.marginTop).toBeUndefined();
  });
});
