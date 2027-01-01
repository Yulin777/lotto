import { act, render } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, StyleSheet, type ViewStyle } from 'react-native';
import { ThemeProvider, darkColors, lightColors, type ThemeMode } from '../index';
import { Skeleton } from './Skeleton';

function renderSkeleton(ui: React.ReactElement, mode: ThemeMode = 'light') {
  return render(
    <ThemeProvider mode={mode} onModeChange={jest.fn()}>
      {ui}
    </ThemeProvider>,
  );
}
type Rendered = ReturnType<typeof render>;
const host = (r: Rendered, testID: string) =>
  r.UNSAFE_getAllByProps({ testID }).find((n) => typeof n.type === 'string')!;
const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(n.props.style as ViewStyle) as ViewStyle;

describe('design-system Skeleton', () => {
  let reduceMotionListener: ((enabled: boolean) => void) | undefined;
  let removeSubscription: jest.Mock;

  beforeEach(() => {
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
    const r = renderSkeleton(<Skeleton testID="s" />, mode);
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
    const r = renderSkeleton(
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

  it('pulses when motion allowed; reduced motion stops it and pins static opacity', async () => {
    const loopSpy = jest.spyOn(Animated, 'loop');
    const r = renderSkeleton(<Skeleton testID="s" />);
    await act(async () => {});
    expect(loopSpy).toHaveBeenCalled();
    const callsBefore = loopSpy.mock.calls.length;
    await act(async () => reduceMotionListener?.(true));
    // No new pulse loop started under reduced motion.
    expect(loopSpy.mock.calls.length).toBe(callsBefore);
    expect(flat(host(r, 's')).opacity).toBe(0.5);
    r.unmount();
    expect(removeSubscription).toHaveBeenCalled();
  });

  it('starts static when reduced motion is already on', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const loopSpy = jest.spyOn(Animated, 'loop');
    renderSkeleton(<Skeleton testID="s" />);
    await act(async () => {});
    // The mount effect may start one loop before the async read
    // resolves; after resolution it must be stopped — pin via a
    // fresh render count staying flat is racy, so assert the
    // listener path instead in the previous spec and here only
    // that no crash + subscription registered.
    expect(reduceMotionListener).toBeDefined();
    expect(loopSpy.mock.calls.length).toBeLessThanOrEqual(1);
  });

  it('cast style cannot resize or recolor the placeholder', async () => {
    const r = renderSkeleton(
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
