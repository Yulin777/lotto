import { renderHook, act } from '@testing-library/react-native';
import { useSetBuilder } from './useSetBuilder';

describe('useSetBuilder', () => {
  it('starts with empty selections', () => {
    const { result } = renderHook(() => useSetBuilder());
    expect(result.current.selectedNumbers).toEqual([]);
    expect(result.current.strongNumber).toBeNull();
    expect(result.current.isComplete).toBe(false);
  });

  it('toggleNumber adds a number', () => {
    const { result } = renderHook(() => useSetBuilder());
    act(() => result.current.toggleNumber(7));
    expect(result.current.selectedNumbers).toEqual([7]);
  });

  it('toggleNumber removes an already-selected number', () => {
    const { result } = renderHook(() => useSetBuilder());
    act(() => result.current.toggleNumber(7));
    act(() => result.current.toggleNumber(7));
    expect(result.current.selectedNumbers).toEqual([]);
  });

  it('enforces max selections (default 6)', () => {
    const { result } = renderHook(() => useSetBuilder(6));
    for (let i = 1; i <= 7; i++) {
      act(() => result.current.toggleNumber(i));
    }
    expect(result.current.selectedNumbers).toHaveLength(6);
    expect(result.current.selectedNumbers).toEqual([1, 2, 3, 4, 5, 6]);
    expect(result.current.atMax).toBe(true);
  });

  it('selectStrong sets the strong number', () => {
    const { result } = renderHook(() => useSetBuilder());
    act(() => result.current.selectStrong(3));
    expect(result.current.strongNumber).toBe(3);
  });

  it('selectStrong replaces previous selection', () => {
    const { result } = renderHook(() => useSetBuilder());
    act(() => result.current.selectStrong(3));
    act(() => result.current.selectStrong(5));
    expect(result.current.strongNumber).toBe(5);
  });

  it('selectStrong deselects when same number tapped', () => {
    const { result } = renderHook(() => useSetBuilder());
    act(() => result.current.selectStrong(3));
    act(() => result.current.selectStrong(3));
    expect(result.current.strongNumber).toBeNull();
  });

  it('isComplete is true when selections match max + strong selected', () => {
    const { result } = renderHook(() => useSetBuilder(6));
    for (let i = 1; i <= 6; i++) {
      act(() => result.current.toggleNumber(i));
    }
    act(() => result.current.selectStrong(1));
    expect(result.current.isComplete).toBe(true);
  });

  it('clear resets everything', () => {
    const { result } = renderHook(() => useSetBuilder());
    act(() => result.current.toggleNumber(7));
    act(() => result.current.toggleNumber(14));
    act(() => result.current.selectStrong(3));
    act(() => result.current.clear());
    expect(result.current.selectedNumbers).toEqual([]);
    expect(result.current.strongNumber).toBeNull();
    expect(result.current.isComplete).toBe(false);
  });

  it('changeSetSize updates maxNumbers', () => {
    const { result } = renderHook(() => useSetBuilder(6));
    expect(result.current.maxNumbers).toBe(6);
    act(() => result.current.changeSetSize(10));
    expect(result.current.maxNumbers).toBe(10);
    expect(result.current.setSize).toBe(10);
  });

  it('changeSetSize trims excess numbers (keeps earliest)', () => {
    const { result } = renderHook(() => useSetBuilder(8));
    // Select 8 numbers
    for (let i = 1; i <= 8; i++) {
      act(() => result.current.toggleNumber(i));
    }
    expect(result.current.selectedNumbers).toHaveLength(8);
    // Reduce to 6 — should keep first 6
    act(() => result.current.changeSetSize(6));
    expect(result.current.selectedNumbers).toEqual([1, 2, 3, 4, 5, 6]);
    expect(result.current.maxNumbers).toBe(6);
  });

  it('changeSetSize does not trim when new size >= current count', () => {
    const { result } = renderHook(() => useSetBuilder(6));
    act(() => result.current.toggleNumber(1));
    act(() => result.current.toggleNumber(2));
    act(() => result.current.changeSetSize(8));
    expect(result.current.selectedNumbers).toEqual([1, 2]);
  });

  it('enforces new max after changeSetSize', () => {
    const { result } = renderHook(() => useSetBuilder(8));
    // Select 6 numbers, then reduce to 6
    for (let i = 1; i <= 6; i++) {
      act(() => result.current.toggleNumber(i));
    }
    act(() => result.current.changeSetSize(6));
    // Now at max — 7th number should be rejected
    act(() => result.current.toggleNumber(7));
    expect(result.current.selectedNumbers).toEqual([1, 2, 3, 4, 5, 6]);
    expect(result.current.selectedNumbers).toHaveLength(6);
  });

  it('strong number is unaffected by set size change', () => {
    const { result } = renderHook(() => useSetBuilder(8));
    act(() => result.current.selectStrong(5));
    act(() => result.current.changeSetSize(6));
    expect(result.current.strongNumber).toBe(5);
  });

  it('applyQuickPick fills numbers matching setSize and sets strongNumber', () => {
    const { result } = renderHook(() => useSetBuilder(6));
    act(() => result.current.applyQuickPick());
    expect(result.current.selectedNumbers).toHaveLength(6);
    expect(result.current.strongNumber).toBeGreaterThanOrEqual(1);
    expect(result.current.strongNumber).toBeLessThanOrEqual(7);
    expect(result.current.isComplete).toBe(true);
  });

  it('applyQuickPick replaces previous selections', () => {
    const { result } = renderHook(() => useSetBuilder(6));
    act(() => result.current.toggleNumber(1));
    act(() => result.current.toggleNumber(2));
    act(() => result.current.selectStrong(3));
    act(() => result.current.applyQuickPick());
    expect(result.current.selectedNumbers).toHaveLength(6);
    expect(result.current.isComplete).toBe(true);
  });

  it('applyQuickPick respects current setSize', () => {
    const { result } = renderHook(() => useSetBuilder(6));
    act(() => result.current.changeSetSize(10));
    act(() => result.current.applyQuickPick());
    expect(result.current.selectedNumbers).toHaveLength(10);
    expect(result.current.isComplete).toBe(true);
  });
});
