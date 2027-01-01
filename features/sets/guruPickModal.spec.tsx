import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import GuruPickModal from '@/app/modal/guruPick';
import { GuruFilterCards } from '@/features/sets/components/guruFilterCards';
import { useFilterStore } from '@/features/sets/filterStore';
import { useSetStore } from '@/features/sets/setStore';
import { useBulkStore } from '@/features/sets/bulkStore';

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockRecordUsage = jest.fn();
let mockDrawsLoading = false;
let mockEntitlements = {
  canSmartPick: true,
  gateReason: null as string | null,
  canSaveSet: true,
  setCount: 2,
  setLimit: 10,
};

jest.mock('expo-crypto', () => ({
  randomUUID: () => 'mock-uuid-' + Math.random().toString(36).slice(2),

  getRandomValues: <T extends ArrayBufferView | null>(array: T) => globalThis.crypto.getRandomValues(array as never) as T,}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'Light' },
  NotificationFeedbackType: { Success: 'Success' },
}));

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
    from: jest.fn(() => ({
      insert: jest.fn().mockResolvedValue({ error: null }),
      update: jest.fn(() => ({ eq: jest.fn().mockResolvedValue({ error: null }) })),
      delete: jest.fn(() => ({ eq: jest.fn().mockResolvedValue({ error: null }) })),
    })),
  },
}));

jest.mock('expo-router', () => ({
  router: {
    back: (...args: unknown[]) => mockBack(...args),
    push: (...args: unknown[]) => mockPush(...args),
  },
}));

jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: {
    View: 'View',
    Text: 'Text',
    createAnimatedComponent: (c: unknown) => c,
  },
  useReducedMotion: () => true,
  useSharedValue: (v: unknown) => ({ value: v }),
  useAnimatedStyle: (fn: () => unknown) => fn(),
  withTiming: (v: unknown) => v,
  withSpring: (v: unknown) => v,
  interpolateColor: (_v: number, _in: number[], out: string[]) => out[0],
}));

jest.mock('@/lib/entitlements', () => ({
  useEntitlements: () => mockEntitlements,
  useRecordSmartPick: () => mockRecordUsage,
}));

// Real history, as the hook now hands it over: it falls back to the bundled snapshot,
// so an empty history is the rare case, not the default (#159).
const DEFAULT_DRAWS: { drawNumber: number; date: string; time: string; numbers: number[]; strongNumber: number; totalPrizes: number }[] = [
  { drawNumber: 3999, date: '2026-12-29', time: '23:15', numbers: [5, 13, 19, 24, 31, 34], strongNumber: 5, totalPrizes: 0 },
  { drawNumber: 3998, date: '2026-12-26', time: '23:13', numbers: [15, 18, 21, 26, 27, 37], strongNumber: 6, totalPrizes: 0 },
];
let mockDraws = DEFAULT_DRAWS;
jest.mock('@/features/results/useFullDrawHistory', () => ({
  useFullDrawHistory: () => ({ draws: mockDraws, isLoading: mockDrawsLoading, isError: false, isFallback: false }),
}));

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

jest.mock('@/features/sets/components/slider', () => ({
  Slider: () => null,
}));

jest.mock('@/features/sets/components/rangeSlider', () => ({
  RangeSlider: () => null,
}));

describe('GuruPickModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDraws = DEFAULT_DRAWS;
    mockDrawsLoading = false;
    useFilterStore.getState().resetFilters();
    useSetStore.setState({ sets: [], pendingDeletes: [] });
    useBulkStore.getState().clear();
    mockEntitlements = {
      canSmartPick: true,
      gateReason: null,
      canSaveSet: true,
      setCount: 2,
      setLimit: 10,
    };
  });

  it('disables Generate and Generate 20 when no filters are active', () => {
    const { getByLabelText } = render(<GuruPickModal />);
    expect(getByLabelText('Generate set with filters').props.accessibilityState?.disabled).toBe(true);
    expect(getByLabelText('Generate 20 sets').props.accessibilityState?.disabled).toBe(true);
  });

  it('takes the free limits from the shared entitlement constants', () => {
    // The module is mocked above, so read the real constants the screen imports.
    const { FREE_SET_LIMIT, FREE_SMART_PICKS_PER_WEEK } = jest.requireActual('@/lib/entitlements');
    expect(FREE_SET_LIMIT).toBe(10);
    expect(FREE_SMART_PICKS_PER_WEEK).toBe(3);

    mockEntitlements = { ...mockEntitlements, canSaveSet: false, setCount: FREE_SET_LIMIT };
    const { getAllByText } = render(<GuruPickModal />);

    expect(getAllByText(new RegExp(`${FREE_SET_LIMIT}`)).length).toBeGreaterThan(0);
  });

  it('renders the shared filter catalogue instead of its own copy of the cards', () => {
    const { UNSAFE_getAllByType } = render(<GuruPickModal />);

    expect(UNSAFE_getAllByType(GuruFilterCards)).toHaveLength(1);
  });

  it('never blocks Generate while the draws are still loading (#159)', () => {
    // Waiting on history used to disable the button, which is the trade-off Ivan called
    // wrong: the filters work off cached or bundled draws, so there is no reason to make
    // the user wait.
    mockDrawsLoading = true;
    useFilterStore.getState().setFrequencyBias({ enabled: true, value: 0.5 });
    const { getByLabelText } = render(<GuruPickModal />);
    expect(getByLabelText('Generate set with filters').props.accessibilityState?.disabled).toBe(false);
    expect(getByLabelText('Generate 20 sets').props.accessibilityState?.disabled).toBe(false);
    mockDrawsLoading = false;
  });

  it('disables Generate only when there is truly no history at all (#159)', () => {
    // No draws and no loading means even the bundled snapshot produced nothing: the one
    // case where the filters cannot run.
    mockDraws = [];
    useFilterStore.getState().setFrequencyBias({ enabled: true, value: 0.5 });
    const { getByLabelText, queryByText } = render(<GuruPickModal />);
    expect(getByLabelText('Generate set with filters').props.accessibilityState?.disabled).toBe(true);
    fireEvent.press(getByLabelText('Generate set with filters'));
    expect(queryByText(/Historical draw data required/i)).toBeNull();
    expect(mockRecordUsage).not.toHaveBeenCalled();
  });

  it('generates a set, records usage, and saves to setStore', () => {
    useFilterStore.getState().setOddEvenRatio('3:3');
    const { getByLabelText } = render(<GuruPickModal />);

    fireEvent.press(getByLabelText('Generate set with filters'));
    expect(mockRecordUsage).toHaveBeenCalledTimes(1);

    fireEvent.press(getByLabelText('Save generated set'));
    expect(useSetStore.getState().sets).toHaveLength(1);
    expect(useSetStore.getState().sets[0].source).toBe('smart_pick');
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('disables Re-generate when smart pick limit is reached after generating', () => {
    useFilterStore.getState().setOddEvenRatio('3:3');
    const { getByLabelText, rerender } = render(<GuruPickModal />);

    fireEvent.press(getByLabelText('Generate set with filters'));

    mockEntitlements = {
      ...mockEntitlements,
      canSmartPick: false,
      gateReason: '3/3 free Guru Picks used this week',
    };
    rerender(<GuruPickModal />);

    expect(getByLabelText('Re-generate set').props.accessibilityState?.disabled).toBe(true);
  });

  it('shows set limit notice and disables Save Set when set limit is reached', () => {
    useFilterStore.getState().setOddEvenRatio('3:3');
    mockEntitlements = {
      ...mockEntitlements,
      canSaveSet: false,
      setCount: 10,
      setLimit: 10,
    };
    const { getByLabelText, getByText } = render(<GuruPickModal />);

    fireEvent.press(getByLabelText('Generate set with filters'));
    expect(getByText(/Set limit reached \(10\/10\)/)).toBeTruthy();
    expect(getByLabelText('Save generated set').props.accessibilityState?.disabled).toBe(true);
  });

  it('generates 20 bulk sets and navigates to bulkReview', () => {
    useFilterStore.getState().setOddEvenRatio('3:3');
    const { getByLabelText } = render(<GuruPickModal />);

    fireEvent.press(getByLabelText('Generate 20 sets'));
    expect(mockRecordUsage).toHaveBeenCalledTimes(1);
    expect(useBulkStore.getState().sets.length).toBeGreaterThan(0);
    expect(mockPush).toHaveBeenCalledWith('/modal/bulkReview');
  });
});
