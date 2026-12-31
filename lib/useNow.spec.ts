import { renderHook, act } from '@testing-library/react-native';
import { useNow } from './useNow';

describe('useNow', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('returns the current time and refreshes on the interval', () => {
    jest.setSystemTime(new Date('2026-12-31T10:00:00Z'));
    const { result } = renderHook(() => useNow(60_000));
    expect(result.current.toISOString()).toBe('2026-12-31T10:00:00.000Z');

    act(() => {
      jest.advanceTimersByTime(60_000);
    });
    expect(result.current.toISOString()).toBe('2026-12-31T10:01:00.000Z');
  });

  it('stops ticking after unmount', () => {
    const { result, unmount } = renderHook(() => useNow(60_000));
    const before = result.current;
    unmount();
    act(() => {
      jest.advanceTimersByTime(120_000);
    });
    expect(result.current).toBe(before);
  });
});
