import { renderHook, act } from '@testing-library/react-native';
import { useQuickPickAnimation } from './useQuickPickAnimation';

describe('useQuickPickAnimation (#97)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('reveals one number per step and then the strong number', () => {
    const revealed: number[] = [];
    const onDone = jest.fn();
    const { result } = renderHook(() => useQuickPickAnimation());

    act(() => {
      result.current.start([3, 9, 21], { onNumber: (n) => revealed.push(n), onDone });
    });
    expect(result.current.isAnimating).toBe(true);

    // Steps land at 0, 50 and 100ms; the strong number follows 50ms after the last.
    act(() => {
      jest.advanceTimersByTime(120);
    });
    expect(revealed).toEqual([3, 9, 21]);
    expect(onDone).not.toHaveBeenCalled();

    act(() => {
      jest.runAllTimers();
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(result.current.isAnimating).toBe(false);
  });

  it('ignores a second start while one is running, so one tap makes one set', () => {
    const first: number[] = [];
    const second: number[] = [];
    const { result } = renderHook(() => useQuickPickAnimation());

    let secondStarted = true;
    act(() => {
      result.current.start([1, 2, 3, 4, 5, 6], { onNumber: (n) => first.push(n), onDone: () => {} });
      secondStarted = result.current.start([7, 8], { onNumber: (n) => second.push(n), onDone: () => {} });
    });

    expect(secondStarted).toBe(false);

    act(() => {
      jest.runAllTimers();
    });
    expect(first).toEqual([1, 2, 3, 4, 5, 6]);
    expect(second).toEqual([]);
  });

  it('runs onStart only when the animation actually starts', () => {
    const onStart = jest.fn();
    const { result } = renderHook(() => useQuickPickAnimation());

    act(() => {
      result.current.start([1], { onStart, onNumber: () => {}, onDone: () => {} });
      result.current.start([2], { onStart, onNumber: () => {}, onDone: () => {} });
    });

    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('cancel stops the reveal and leaves the numbers already shown', () => {
    const revealed: number[] = [];
    const onDone = jest.fn();
    const { result } = renderHook(() => useQuickPickAnimation());

    act(() => {
      result.current.start([4, 5, 6], { onNumber: (n) => revealed.push(n), onDone });
    });
    act(() => {
      jest.advanceTimersByTime(60);
    });
    act(() => {
      result.current.cancel();
    });
    act(() => {
      jest.runAllTimers();
    });

    expect(revealed).toEqual([4, 5]);
    expect(onDone).not.toHaveBeenCalled();
    expect(result.current.isAnimating).toBe(false);
  });

  it('is usable again after the effect re-runs without an unmount (#97)', () => {
    // StrictMode's double invoke in dev, and Fast Refresh, re-run the effect
    // without unmounting. Clearing the timers without resetting the flag left
    // the hook stuck in "running" and Quick Pick disabled for good.
    const first = renderHook(() => useQuickPickAnimation());
    act(() => {
      first.result.current.start([1, 2], { onNumber: () => {}, onDone: () => {} });
    });
    expect(first.result.current.isAnimating).toBe(true);

    first.rerender(undefined);
    first.unmount();

    const second = renderHook(() => useQuickPickAnimation());
    let started = false;
    act(() => {
      started = second.result.current.start([1, 2], { onNumber: () => {}, onDone: () => {} });
    });
    expect(started).toBe(true);
  });

  it('refuses to start with nothing to reveal instead of wedging', () => {
    const { result } = renderHook(() => useQuickPickAnimation());

    let started = true;
    act(() => {
      started = result.current.start([], { onNumber: () => {}, onDone: () => {} });
    });

    expect(started).toBe(false);
    expect(result.current.isAnimating).toBe(false);
    expect(result.current.canStart()).toBe(true);
  });

  it('clears the running flag when the caller throws before any timer is set', () => {
    const { result } = renderHook(() => useQuickPickAnimation());

    expect(() => {
      act(() => {
        result.current.start([5], {
          onStart: () => {
            throw new Error('boom');
          },
          onNumber: () => {},
          onDone: () => {},
        });
      });
    }).toThrow('boom');

    expect(result.current.isAnimating).toBe(false);
    expect(result.current.canStart()).toBe(true);
  });
});
