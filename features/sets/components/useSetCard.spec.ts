import { renderHook, act } from '@testing-library/react-native';
import { useSetCard } from './useSetCard';
import type { LottoSet } from '../../../lib/types';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium' },
}));

const set: LottoSet = {
  id: 'set-1',
  userId: 'user-1',
  numbers: [3, 7, 14, 21, 28, 35],
  strongNumber: 5,
  setSize: 6,
  isDoubleLotto: false,
  isPinned: false,
  source: 'manual',
  filterConfig: null,
  createdAt: '2026-04-06T12:00:00.000Z',
};

const guruConfig = {
  frequencyBias: null,
  overduePriority: null,
  pairSynergy: true,
  oddEvenRatio: '3:3' as const,
  highLowBalance: null,
  sumRange: { enabled: true, min: 100, max: 130 },
  primeBias: false,
  whitelist: [],
  blacklist: [],
  maxConsecutive: null,
  avoidPastWinners: false,
};

/**
 * The decisions the card used to make inline (#319, 6/6), pinned at the hook
 * the split created: the badge and the menu handlers. The component spec
 * still drives the rendered card.
 */
describe('useSetCard (#319)', () => {
  it('labels the badge by source and counts guru filters', async () => {
    const manual = await renderHook(() => useSetCard({ set }));
    expect(manual.result.current.badgeText).toBe('Manual');
    expect(manual.result.current.canShowFilters).toBe(false);

    const quick = await renderHook(() => useSetCard({ set: { ...set, source: 'quick_pick' } }));
    expect(quick.result.current.badgeText).toBe('Quick Pick');

    const guru = await renderHook(() =>
      useSetCard({ set: { ...set, source: 'smart_pick', filterConfig: guruConfig } }),
    );
    expect(guru.result.current.badgeText).toBe('Expert Pick · 3');
    expect(guru.result.current.canShowFilters).toBe(true);
    expect(guru.result.current.appliedFilters.length).toBeGreaterThan(0);
  });

  it('opens the menu on long press and closes it on pin and delete', async () => {
    const onTogglePin = jest.fn();
    const onDelete = jest.fn();
    const { result } = await renderHook(() => useSetCard({ set, onTogglePin, onDelete }));

    await act(async () => result.current.handleLongPress());
    expect(result.current.menuVisible).toBe(true);

    await act(async () => result.current.handlePin());
    expect(result.current.menuVisible).toBe(false);
    expect(onTogglePin).toHaveBeenCalledWith('set-1');

    await act(async () => result.current.handleLongPress());
    await act(async () => result.current.handleDelete());
    expect(result.current.menuVisible).toBe(false);
    expect(onDelete).toHaveBeenCalledWith('set-1');
  });

  it('tolerates missing pin/delete handlers', async () => {
    const { result } = await renderHook(() => useSetCard({ set }));
    await act(async () => result.current.handleLongPress());
    await act(async () => result.current.handlePin());
    expect(result.current.menuVisible).toBe(false);

    await act(async () => result.current.handleLongPress());
    await act(async () => result.current.handleDelete());
    expect(result.current.menuVisible).toBe(false);
  });

  it('labels a smart pick without a filter config with no count suffix', async () => {
    const guru = await renderHook(() => useSetCard({ set: { ...set, source: 'smart_pick' } }));
    expect(guru.result.current.badgeText).toBe('Expert Pick');
    expect(guru.result.current.canShowFilters).toBe(false);
  });
});
